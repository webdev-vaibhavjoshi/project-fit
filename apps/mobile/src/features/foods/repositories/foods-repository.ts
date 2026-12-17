/**
 * @file Parameterized SQLite repository and mapper for the local food database and resolver index.
 */
import {
  foodNameSimilarity,
  normalizeFoodKey,
  uuidv7,
  type Food,
  type FoodSource,
  type ResolutionSource,
} from '@nutritrack/shared';
import { enqueueOutboxMutation, getDatabase, type SqliteExecutor } from '../../../db';

interface FoodRow extends Record<string, unknown> {
  id: string;
  owner_user_id: string | null;
  name: string;
  norm_key: string;
  unit: string;
  grams_per_unit: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  source: FoodSource;
  confidence: number;
  verified: number;
  is_favorite: number;
  use_count: number;
  last_used_at: string | null;
  version: number;
  device_id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

/**
 * Result of resolving a query against the local food index before calling Gemini.
 */
export interface FoodResolutionMatch {
  food: Food;
  resolutionSource: Extract<ResolutionSource, 'exact' | 'alias' | 'fuzzy'>;
  similarity: number;
  needsConfirmation: boolean;
}

/**
 * Convert SQLite `foods` row into domain `Food`.
 */
export function mapFoodRowToDomain(row: FoodRow): Food {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    name: row.name,
    normKey: row.norm_key,
    unit: row.unit,
    gramsPerUnit: Number(row.grams_per_unit),
    kcal: Number(row.kcal),
    proteinG: Number(row.protein_g),
    carbsG: Number(row.carbs_g),
    fatG: Number(row.fat_g),
    source: row.source,
    confidence: Number(row.confidence),
    verified: Boolean(row.verified),
    isFavorite: Boolean(row.is_favorite),
    useCount: Number(row.use_count),
    lastUsedAt: row.last_used_at,
    version: Number(row.version),
    deviceId: row.device_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

const SOURCE_PRIORITY_SQL = "CASE source WHEN 'user' THEN 0 WHEN 'seed' THEN 1 ELSE 2 END";

/**
 * Search foods visible to the user (custom/AI owned + global seed foods).
 */
export async function listFoods(
  db: SqliteExecutor | undefined,
  userId: string,
  searchTerm = '',
  onlyFavorites = false,
): Promise<Food[]> {
  const exec = db ?? (await getDatabase());
  const norm = normalizeFoodKey(searchTerm);
  const like = `%${norm}%`;
  const rows = await exec.query<FoodRow>(
    `SELECT * FROM foods
     WHERE deleted_at IS NULL
       AND (owner_user_id IS NULL OR owner_user_id = ?)
       AND (? = '' OR norm_key LIKE ?)
       AND (? = 0 OR is_favorite = 1)
     ORDER BY is_favorite DESC, ${SOURCE_PRIORITY_SQL}, use_count DESC, name ASC
     LIMIT 200`,
    [userId, norm, like, onlyFavorites ? 1 : 0],
  );
  return rows.map(mapFoodRowToDomain);
}

/**
 * Fetch a single food by ID or null if deleted/missing.
 */
export async function getFoodById(
  db: SqliteExecutor | undefined,
  foodId: string,
): Promise<Food | null> {
  const exec = db ?? (await getDatabase());
  const [row] = await exec.query<FoodRow>(
    'SELECT * FROM foods WHERE id = ? AND deleted_at IS NULL',
    [foodId],
  );
  return row ? mapFoodRowToDomain(row) : null;
}

/**
 * Resolve a food name offline: user/global exact norm_key -> food_aliases -> fuzzy match.
 * Fuzzy scores below 0.9 require explicit user confirmation per F-01.
 */
export async function resolveLocalFoodMatch(
  db: SqliteExecutor | undefined,
  userId: string,
  queryText: string,
): Promise<FoodResolutionMatch | null> {
  const exec = db ?? (await getDatabase());
  const norm = normalizeFoodKey(queryText);
  if (!norm) return null;

  const exactRows = await exec.query<FoodRow>(
    `SELECT * FROM foods
     WHERE deleted_at IS NULL
       AND (owner_user_id IS NULL OR owner_user_id = ?)
       AND norm_key = ?
     ORDER BY ${SOURCE_PRIORITY_SQL}, use_count DESC
     LIMIT 1`,
    [userId, norm],
  );
  if (exactRows[0]) {
    return {
      food: mapFoodRowToDomain(exactRows[0]),
      resolutionSource: 'exact',
      similarity: 1,
      needsConfirmation: false,
    };
  }

  const aliasRows = await exec.query<FoodRow>(
    `SELECT f.* FROM food_aliases a
     JOIN foods f ON f.id = a.food_id
     WHERE a.deleted_at IS NULL
       AND f.deleted_at IS NULL
       AND (a.owner_user_id IS NULL OR a.owner_user_id = ?)
       AND a.norm_alias = ?
     ORDER BY CASE f.source WHEN 'user' THEN 0 WHEN 'seed' THEN 1 ELSE 2 END, f.use_count DESC
     LIMIT 1`,
    [userId, norm],
  );
  if (aliasRows[0]) {
    return {
      food: mapFoodRowToDomain(aliasRows[0]),
      resolutionSource: 'alias',
      similarity: 0.98,
      needsConfirmation: false,
    };
  }

  const candidates = await exec.query<FoodRow>(
    `SELECT * FROM foods
     WHERE deleted_at IS NULL AND (owner_user_id IS NULL OR owner_user_id = ?)
     ORDER BY ${SOURCE_PRIORITY_SQL}, use_count DESC
     LIMIT 300`,
    [userId],
  );

  let bestFood: FoodRow | null = null;
  let bestScore = 0;
  for (const row of candidates) {
    const score = foodNameSimilarity(norm, row.name);
    if (score > bestScore) {
      bestScore = score;
      bestFood = row;
    }
  }

  if (bestFood && bestScore >= 0.72) {
    return {
      food: mapFoodRowToDomain(bestFood),
      resolutionSource: 'fuzzy',
      similarity: bestScore,
      needsConfirmation: bestScore < 0.9,
    };
  }

  return null;
}

/**
 * Create or update a user-custom or AI-resolved food item and enqueue an outbox mutation.
 */
export async function saveFood(
  db: SqliteExecutor | undefined,
  input: {
    id?: string;
    ownerUserId: string;
    name: string;
    unit: string;
    gramsPerUnit: number;
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    source: Extract<FoodSource, 'user' | 'ai'>;
    confidence?: number;
    verified?: boolean;
    deviceId: string;
  },
): Promise<Food> {
  const exec = db ?? (await getDatabase());
  const id = input.id ?? uuidv7();
  const now = new Date().toISOString();
  const normKey = normalizeFoodKey(input.name);

  return exec.transaction(async (tx) => {
    const existing = await tx.query<FoodRow>('SELECT * FROM foods WHERE id = ?', [id]);
    const nextVersion = existing[0] ? Number(existing[0].version) + 1 : 1;
    const createdAt = existing[0]?.created_at ?? now;
    const isFav = existing[0] ? Number(existing[0].is_favorite) : 0;
    const useCount = existing[0] ? Number(existing[0].use_count) : 0;

    await tx.run(
      `INSERT INTO foods (
        id, owner_user_id, name, norm_key, unit, grams_per_unit, kcal, protein_g, carbs_g, fat_g,
        source, confidence, verified, is_favorite, use_count, last_used_at, version, device_id, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
      ON CONFLICT (id) DO UPDATE SET
        name = excluded.name,
        norm_key = excluded.norm_key,
        unit = excluded.unit,
        grams_per_unit = excluded.grams_per_unit,
        kcal = excluded.kcal,
        protein_g = excluded.protein_g,
        carbs_g = excluded.carbs_g,
        fat_g = excluded.fat_g,
        source = excluded.source,
        confidence = excluded.confidence,
        verified = excluded.verified,
        version = excluded.version,
        device_id = excluded.device_id,
        updated_at = excluded.updated_at,
        deleted_at = NULL`,
      [
        id,
        input.ownerUserId,
        input.name.trim(),
        normKey,
        input.unit.trim(),
        input.gramsPerUnit,
        input.kcal,
        input.proteinG,
        input.carbsG,
        input.fatG,
        input.source,
        input.confidence ?? 1,
        input.verified ? 1 : 0,
        isFav,
        useCount,
        existing[0]?.last_used_at ?? null,
        nextVersion,
        input.deviceId,
        createdAt,
        now,
      ],
    );

    const [saved] = await tx.query<FoodRow>('SELECT * FROM foods WHERE id = ?', [id]);
    const domain = mapFoodRowToDomain(saved!);
    await enqueueOutboxMutation(
      tx,
      { entity: 'foods', entityId: id, op: 'upsert', payload: { ...domain } },
      now,
    );
    return domain;
  });
}

/**
 * Toggle favorite status on a user food and queue sync update.
 */
export async function toggleFoodFavorite(
  db: SqliteExecutor | undefined,
  foodId: string,
  deviceId: string,
): Promise<boolean> {
  const exec = db ?? (await getDatabase());
  const now = new Date().toISOString();
  return exec.transaction(async (tx) => {
    const [row] = await tx.query<FoodRow>(
      'SELECT * FROM foods WHERE id = ? AND deleted_at IS NULL',
      [foodId],
    );
    if (!row) return false;
    const nextFav = row.is_favorite ? 0 : 1;
    await tx.run(
      'UPDATE foods SET is_favorite = ?, version = version + 1, device_id = ?, updated_at = ? WHERE id = ?',
      [nextFav, deviceId, now, foodId],
    );
    return Boolean(nextFav);
  });
}
