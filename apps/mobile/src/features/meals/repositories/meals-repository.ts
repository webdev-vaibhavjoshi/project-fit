/**
 * @file Parameterized SQLite repository and mapper for meals, meal items, and atomic rollups.
 */
import {
  uuidv7,
  type Meal,
  type MealItem,
  type MealSlot,
  type MealSource,
  type ResolutionSource,
} from '@nutritrack/shared';
import {
  enqueueOutboxMutation,
  getDatabase,
  recomputeDailyRollup,
  type SqliteExecutor,
} from '../../../db';

interface MealRow extends Record<string, unknown> {
  id: string;
  user_id: string;
  local_date: string;
  tz_offset_min: number;
  logged_at: string;
  slot: MealSlot;
  title: string;
  source: MealSource;
  total_kcal: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
  notes: string;
  version: number;
  device_id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface MealItemRow extends Record<string, unknown> {
  id: string;
  meal_id: string;
  user_id: string;
  food_id: string | null;
  item_name: string;
  qty: number;
  unit: string;
  grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  resolution_source: ResolutionSource;
  version: number;
  device_id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

/**
 * Map a SQLite `meal_items` row to domain `MealItem`.
 */
export function mapMealItemRowToDomain(row: MealItemRow): MealItem {
  return {
    id: row.id,
    mealId: row.meal_id,
    userId: row.user_id,
    foodId: row.food_id,
    itemName: row.item_name,
    qty: Number(row.qty),
    unit: row.unit,
    grams: Number(row.grams),
    kcal: Number(row.kcal),
    proteinG: Number(row.protein_g),
    carbsG: Number(row.carbs_g),
    fatG: Number(row.fat_g),
    resolutionSource: row.resolution_source,
    version: Number(row.version),
    deviceId: row.device_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

/**
 * Map a SQLite `meals` row plus optional items to domain `Meal`.
 */
export function mapMealRowToDomain(row: MealRow, items?: MealItem[]): Meal {
  return {
    id: row.id,
    userId: row.user_id,
    localDate: row.local_date,
    tzOffsetMin: Number(row.tz_offset_min),
    loggedAt: row.logged_at,
    slot: row.slot,
    title: row.title,
    source: row.source,
    totalKcal: Number(row.total_kcal),
    totalProteinG: Number(row.total_protein_g),
    totalCarbsG: Number(row.total_carbs_g),
    totalFatG: Number(row.total_fat_g),
    notes: row.notes,
    version: Number(row.version),
    deviceId: row.device_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    items,
  };
}

export interface NewMealItemInput {
  id?: string;
  foodId?: string | null;
  itemName: string;
  qty: number;
  unit: string;
  grams: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  resolutionSource: ResolutionSource;
}

export interface CreateMealInput {
  id?: string;
  userId: string;
  localDate: string;
  tzOffsetMin: number;
  loggedAt?: string;
  slot: MealSlot;
  title: string;
  source: MealSource;
  notes?: string;
  deviceId: string;
  items: ReadonlyArray<NewMealItemInput>;
}

/**
 * Insert a meal and its snapshot items inside one transaction, recompute daily_rollups,
 * and enqueue sync outbox mutations.
 */
export async function createMealWithItems(
  db: SqliteExecutor | undefined,
  input: CreateMealInput,
): Promise<Meal> {
  const exec = db ?? (await getDatabase());
  const mealId = input.id ?? uuidv7();
  const now = new Date().toISOString();
  const loggedAt = input.loggedAt ?? now;

  const totalKcal = Math.round(input.items.reduce((acc, item) => acc + item.kcal, 0));
  const totalProteinG = Math.round(input.items.reduce((acc, i) => acc + i.proteinG, 0) * 100) / 100;
  const totalCarbsG = Math.round(input.items.reduce((acc, i) => acc + i.carbsG, 0) * 100) / 100;
  const totalFatG = Math.round(input.items.reduce((acc, i) => acc + i.fatG, 0) * 100) / 100;

  return exec.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO meals (
        id, user_id, local_date, tz_offset_min, logged_at, slot, title, source,
        total_kcal, total_protein_g, total_carbs_g, total_fat_g, notes,
        version, device_id, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, NULL)`,
      [
        mealId,
        input.userId,
        input.localDate,
        input.tzOffsetMin,
        loggedAt,
        input.slot,
        input.title.trim(),
        input.source,
        totalKcal,
        totalProteinG,
        totalCarbsG,
        totalFatG,
        input.notes ?? '',
        input.deviceId,
        now,
        now,
      ],
    );

    const savedItems: MealItem[] = [];
    for (const item of input.items) {
      const itemId = item.id ?? uuidv7();
      await tx.run(
        `INSERT INTO meal_items (
          id, meal_id, user_id, food_id, item_name, qty, unit, grams,
          kcal, protein_g, carbs_g, fat_g, resolution_source,
          version, device_id, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, NULL)`,
        [
          itemId,
          mealId,
          input.userId,
          item.foodId ?? null,
          item.itemName,
          item.qty,
          item.unit,
          item.grams,
          item.kcal,
          item.proteinG,
          item.carbsG,
          item.fatG,
          item.resolutionSource,
          input.deviceId,
          now,
          now,
        ],
      );

      if (item.foodId) {
        await tx.run('UPDATE foods SET use_count = use_count + 1, last_used_at = ? WHERE id = ?', [
          now,
          item.foodId,
        ]);
      }

      const [itemRow] = await tx.query<MealItemRow>('SELECT * FROM meal_items WHERE id = ?', [
        itemId,
      ]);
      const itemDomain = mapMealItemRowToDomain(itemRow!);
      savedItems.push(itemDomain);
      await enqueueOutboxMutation(
        tx,
        { entity: 'meal_items', entityId: itemId, op: 'upsert', payload: { ...itemDomain } },
        now,
      );
    }

    const [mealRow] = await tx.query<MealRow>('SELECT * FROM meals WHERE id = ?', [mealId]);
    const mealDomain = mapMealRowToDomain(mealRow!, savedItems);
    await enqueueOutboxMutation(
      tx,
      { entity: 'meals', entityId: mealId, op: 'upsert', payload: { ...mealDomain } },
      now,
    );
    await recomputeDailyRollup(tx, input.userId, input.localDate, now);
    return mealDomain;
  });
}

/**
 * List active meals for a single local_date along with their child meal items.
 */
export async function listMealsByDate(
  db: SqliteExecutor | undefined,
  userId: string,
  localDate: string,
): Promise<Meal[]> {
  const exec = db ?? (await getDatabase());
  const rows = await exec.query<MealRow>(
    `SELECT * FROM meals
     WHERE user_id = ? AND local_date = ? AND deleted_at IS NULL
     ORDER BY logged_at DESC, created_at DESC`,
    [userId, localDate],
  );
  if (rows.length === 0) return [];

  const result: Meal[] = [];
  for (const row of rows) {
    const itemRows = await exec.query<MealItemRow>(
      'SELECT * FROM meal_items WHERE meal_id = ? AND deleted_at IS NULL ORDER BY created_at ASC',
      [row.id],
    );
    result.push(mapMealRowToDomain(row, itemRows.map(mapMealItemRowToDomain)));
  }
  return result;
}

/**
 * Soft-delete a meal + its items, update `daily_rollups`, and queue deletion tombstone.
 */
export async function softDeleteMeal(
  db: SqliteExecutor | undefined,
  mealId: string,
  deviceId: string,
): Promise<void> {
  const exec = db ?? (await getDatabase());
  const now = new Date().toISOString();
  await exec.transaction(async (tx) => {
    const [meal] = await tx.query<MealRow>(
      'SELECT * FROM meals WHERE id = ? AND deleted_at IS NULL',
      [mealId],
    );
    if (!meal) return;

    await tx.run(
      'UPDATE meal_items SET deleted_at = ?, updated_at = ?, version = version + 1, device_id = ? WHERE meal_id = ? AND deleted_at IS NULL',
      [now, now, deviceId, mealId],
    );
    await tx.run(
      'UPDATE meals SET deleted_at = ?, updated_at = ?, version = version + 1, device_id = ? WHERE id = ?',
      [now, now, deviceId, mealId],
    );
    await enqueueOutboxMutation(
      tx,
      { entity: 'meals', entityId: mealId, op: 'delete', payload: { id: mealId, deletedAt: now } },
      now,
    );
    await recomputeDailyRollup(tx, meal.user_id, meal.local_date, now);
  });
}

/**
 * Fetch a single meal and its items by ID for 5.5 Meal Detail & 5.9 Edit Entry.
 */
export async function getMealById(
  db: SqliteExecutor | undefined,
  mealId: string,
): Promise<Meal | null> {
  const exec = db ?? (await getDatabase());
  const [row] = await exec.query<MealRow>(
    'SELECT * FROM meals WHERE id = ? AND deleted_at IS NULL',
    [mealId],
  );
  if (!row) return null;
  const items = await exec.query<MealItemRow>(
    'SELECT * FROM meal_items WHERE meal_id = ? AND deleted_at IS NULL ORDER BY created_at ASC',
    [mealId],
  );
  return mapMealRowToDomain(row, items.map(mapMealItemRowToDomain));
}

/**
 * Update an existing meal's slot/title/macros (5.9 EditEntrySheet), recompute rollup & enqueue outbox.
 */
export async function updateMealEntry(
  db: SqliteExecutor | undefined,
  input: {
    mealId: string;
    title: string;
    slot: MealSlot;
    totalKcal: number;
    totalProteinG: number;
    totalCarbsG: number;
    totalFatG: number;
    notes?: string;
    deviceId: string;
  },
): Promise<Meal | null> {
  const exec = db ?? (await getDatabase());
  const now = new Date().toISOString();
  return exec.transaction(async (tx) => {
    const [existing] = await tx.query<MealRow>(
      'SELECT * FROM meals WHERE id = ? AND deleted_at IS NULL',
      [input.mealId],
    );
    if (!existing) return null;

    await tx.run(
      `UPDATE meals
       SET title = ?, slot = ?, total_kcal = ?, total_protein_g = ?, total_carbs_g = ?,
           total_fat_g = ?, notes = ?, version = version + 1, device_id = ?, updated_at = ?
       WHERE id = ?`,
      [
        input.title.trim(),
        input.slot,
        Math.round(input.totalKcal),
        input.totalProteinG,
        input.totalCarbsG,
        input.totalFatG,
        input.notes ?? '',
        input.deviceId,
        now,
        input.mealId,
      ],
    );

    const [updated] = await tx.query<MealRow>('SELECT * FROM meals WHERE id = ?', [input.mealId]);
    const domain = mapMealRowToDomain(updated!);
    await enqueueOutboxMutation(
      tx,
      { entity: 'meals', entityId: input.mealId, op: 'upsert', payload: { ...domain } },
      now,
    );
    await recomputeDailyRollup(tx, existing.user_id, existing.local_date, now);
    return domain;
  });
}

/**
 * Restore a soft-deleted meal (Undo support) and recompute rollups.
 */
export async function restoreMeal(
  db: SqliteExecutor | undefined,
  mealId: string,
  deviceId: string,
): Promise<void> {
  const exec = db ?? (await getDatabase());
  const now = new Date().toISOString();
  await exec.transaction(async (tx) => {
    const [meal] = await tx.query<MealRow>('SELECT * FROM meals WHERE id = ?', [mealId]);
    if (!meal) return;

    await tx.run(
      'UPDATE meals SET deleted_at = NULL, updated_at = ?, version = version + 1, device_id = ? WHERE id = ?',
      [now, deviceId, mealId],
    );
    await tx.run(
      'UPDATE meal_items SET deleted_at = NULL, updated_at = ?, version = version + 1, device_id = ? WHERE meal_id = ?',
      [now, deviceId, mealId],
    );
    await enqueueOutboxMutation(
      tx,
      { entity: 'meals', entityId: mealId, op: 'upsert', payload: { id: mealId } },
      now,
    );
    await recomputeDailyRollup(tx, meal.user_id, meal.local_date, now);
  });
}
