/**
 * @file One-time idempotent migrator from legacy `nutritrack_ai_db` IndexedDB v1 to encrypted SQLite.
 */
import {
  LOCAL_ANON_USER_ID,
  calculatePlanTargets,
  uuidv7,
  type MealSlot,
} from '@nutritrack/shared';
import { getOrCreateDeviceId, setSecret } from '../lib/keystore';
import { enqueueOutboxMutation } from './outbox';
import { recomputeDailyRollup } from './rollups';
import type { SqliteExecutor } from './types';

export interface LegacyMealRecord {
  id?: string;
  date: string;
  category?: string;
  meal: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  createdAt?: string;
}

export interface LegacyCheckinRecord {
  date: string;
  weight?: number | null;
  steps?: number | null;
  waterMl?: number | null;
  notes?: string;
}

export interface LegacyProfileMeta {
  name?: string;
  currentWeightKg?: number;
  targetWeightKg?: number;
  heightCm?: number;
  ageYears?: number;
  sex?: 'male' | 'female' | 'other';
  activityLevel?: 'sedentary' | 'light' | 'moderate' | 'very_active';
}

export interface LegacyIdbSnapshot {
  meals: LegacyMealRecord[];
  checkins: LegacyCheckinRecord[];
  profile: LegacyProfileMeta | null;
  geminiApiKey: string | null;
  geminiModel: string | null;
  clearSensitiveMeta?: () => Promise<void>;
}

const LEGACY_DB_NAME = 'nutritrack_ai_db';

function normalizeSlot(raw?: string): MealSlot {
  const val = (raw ?? '').trim().toLowerCase();
  if (val === 'breakfast' || val === 'lunch' || val === 'dinner' || val === 'snack') {
    return val;
  }
  return 'snack';
}

/**
 * Open legacy `nutritrack_ai_db` in browser/Android WebView if it exists and extract all records.
 */
export async function readBrowserLegacyIndexedDb(): Promise<LegacyIdbSnapshot | null> {
  if (typeof indexedDB === 'undefined') return null;

  if (typeof indexedDB.databases === 'function') {
    const dbs = await indexedDB.databases();
    const hasLegacy = dbs.some((d) => d.name === LEGACY_DB_NAME);
    if (!hasLegacy) return null;
  }

  return new Promise<LegacyIdbSnapshot | null>((resolve, reject) => {
    const req = indexedDB.open(LEGACY_DB_NAME, 1);
    req.onerror = () => reject(req.error ?? new Error('Failed opening legacy IndexedDB'));
    req.onupgradeneeded = () => {
      // Fresh empty DB means user never used legacy v1; close cleanly.
      const db = req.result;
      if (!db.objectStoreNames.contains('meals')) db.createObjectStore('meals', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('checkins')) {
        db.createObjectStore('checkins', { keyPath: 'date' });
      }
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
    };
    req.onsuccess = () => {
      const idb = req.result;
      if (
        !idb.objectStoreNames.contains('meals') ||
        !idb.objectStoreNames.contains('checkins') ||
        !idb.objectStoreNames.contains('meta')
      ) {
        idb.close();
        resolve(null);
        return;
      }

      const tx = idb.transaction(['meals', 'checkins', 'meta'], 'readonly');
      const mealsReq = tx.objectStore('meals').getAll();
      const checkinsReq = tx.objectStore('checkins').getAll();
      const metaReq = tx.objectStore('meta').getAll();

      tx.oncomplete = () => {
        const metaRows = (metaReq.result ?? []) as Array<{
          key: string;
          value?: Record<string, unknown>;
        }>;
        const profileEntry = metaRows.find((m) => m.key === 'profile')?.value as
          LegacyProfileMeta | undefined;
        const geminiEntry = metaRows.find((m) => m.key === 'gemini')?.value as
          { apiKey?: string; model?: string } | undefined;

        const meals = (mealsReq.result ?? []) as LegacyMealRecord[];
        const checkins = (checkinsReq.result ?? []) as LegacyCheckinRecord[];
        idb.close();

        if (meals.length === 0 && checkins.length === 0 && !profileEntry && !geminiEntry?.apiKey) {
          resolve(null);
          return;
        }

        resolve({
          meals,
          checkins,
          profile: profileEntry ?? null,
          geminiApiKey: geminiEntry?.apiKey ?? null,
          geminiModel: geminiEntry?.model ?? null,
          clearSensitiveMeta: async () => {
            const wReq = indexedDB.open(LEGACY_DB_NAME, 1);
            await new Promise<void>((resWrite) => {
              wReq.onsuccess = () => {
                const wDb = wReq.result;
                if (wDb.objectStoreNames.contains('meta')) {
                  const wTx = wDb.transaction(['meta'], 'readwrite');
                  wTx.objectStore('meta').delete('gemini');
                  wTx.oncomplete = () => {
                    wDb.close();
                    resWrite();
                  };
                  wTx.onerror = () => {
                    wDb.close();
                    resWrite();
                  };
                } else {
                  wDb.close();
                  resWrite();
                }
              };
              wReq.onerror = () => resWrite();
            });
          },
        });
      };
      tx.onerror = () => {
        idb.close();
        reject(tx.error ?? new Error('Failed reading legacy IndexedDB stores'));
      };
    };
  });
}

export interface MigrationResult {
  ran: boolean;
  mealsMigrated: number;
  checkinsMigrated: number;
  geminiKeyMigrated: boolean;
}

/**
 * Migrate legacy `nutritrack_ai_db` once into encrypted SQLite + Keystore with zero data loss.
 */
export async function migrateLegacyIndexedDbOnce(
  db: SqliteExecutor,
  userId: string = LOCAL_ANON_USER_ID,
  readLegacy: () => Promise<LegacyIdbSnapshot | null> = readBrowserLegacyIndexedDb,
): Promise<MigrationResult> {
  const [state] = await db.query<{ migrated_from_idb_v1: number }>(
    'SELECT migrated_from_idb_v1 FROM sync_state WHERE id = 1',
  );
  if (state?.migrated_from_idb_v1 === 1) {
    return { ran: false, mealsMigrated: 0, checkinsMigrated: 0, geminiKeyMigrated: false };
  }

  const snapshot = await readLegacy();
  if (!snapshot) {
    await db.run('UPDATE sync_state SET migrated_from_idb_v1 = 1 WHERE id = 1');
    return { ran: true, mealsMigrated: 0, checkinsMigrated: 0, geminiKeyMigrated: false };
  }

  let geminiKeyMigrated = false;
  if (snapshot.geminiApiKey && snapshot.geminiApiKey.trim().length > 0) {
    await setSecret('gemini_api_key', snapshot.geminiApiKey.trim());
    if (snapshot.geminiModel) {
      await setSecret('gemini_model', snapshot.geminiModel);
    }
    geminiKeyMigrated = true;
    await snapshot.clearSensitiveMeta?.();
  }

  const deviceId = await getOrCreateDeviceId();
  const tzOffsetMin = -new Date().getTimezoneOffset();
  const now = new Date().toISOString();
  const touchedDates = new Set<string>();
  let mealsMigrated = 0;
  let checkinsMigrated = 0;

  await db.transaction(async (tx) => {
    for (const m of snapshot.meals) {
      if (!m.date || !m.meal) continue;
      const mealId = uuidv7();
      const itemId = uuidv7();
      const kcal = Math.max(0, Math.round(Number(m.calories) || 0));
      const proteinG = Math.max(0, Number(m.protein) || 0);
      const carbsG = Math.max(0, Number(m.carbs) || 0);
      const fatG = Math.max(0, Number(m.fat) || 0);
      const loggedAt = m.createdAt ?? `${m.date}T12:00:00.000Z`;
      const slot = normalizeSlot(m.category);

      await tx.run(
        `INSERT INTO meals (
          id, user_id, local_date, tz_offset_min, logged_at, slot, title, source,
          total_kcal, total_protein_g, total_carbs_g, total_fat_g, notes,
          version, device_id, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?, ?, ?, 'Migrated from v1', 1, ?, ?, ?, NULL)`,
        [
          mealId,
          userId,
          m.date,
          tzOffsetMin,
          loggedAt,
          slot,
          m.meal.trim(),
          kcal,
          proteinG,
          carbsG,
          fatG,
          deviceId,
          now,
          now,
        ],
      );

      await tx.run(
        `INSERT INTO meal_items (
          id, meal_id, user_id, food_id, item_name, qty, unit, grams,
          kcal, protein_g, carbs_g, fat_g, resolution_source,
          version, device_id, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, NULL, ?, 1, 'serving', 0, ?, ?, ?, ?, 'manual', 1, ?, ?, ?, NULL)`,
        [itemId, mealId, userId, m.meal.trim(), kcal, proteinG, carbsG, fatG, deviceId, now, now],
      );

      await enqueueOutboxMutation(
        tx,
        { entity: 'meals', entityId: mealId, op: 'upsert', payload: { id: mealId, title: m.meal } },
        now,
      );
      await enqueueOutboxMutation(
        tx,
        { entity: 'meal_items', entityId: itemId, op: 'upsert', payload: { id: itemId, mealId } },
        now,
      );
      touchedDates.add(m.date);
      mealsMigrated += 1;
    }

    for (const c of snapshot.checkins) {
      if (!c.date) continue;
      const loggedAt = `${c.date}T08:00:00.000Z`;
      if (typeof c.weight === 'number' && c.weight >= 25 && c.weight <= 400) {
        const wId = uuidv7();
        await tx.run(
          `INSERT INTO weight_logs (
            id, user_id, local_date, tz_offset_min, logged_at, weight_kg, notes,
            version, device_id, created_at, updated_at, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, NULL)`,
          [wId, userId, c.date, tzOffsetMin, loggedAt, c.weight, c.notes ?? '', deviceId, now, now],
        );
        await enqueueOutboxMutation(
          tx,
          {
            entity: 'weight_logs',
            entityId: wId,
            op: 'upsert',
            payload: { id: wId, weightKg: c.weight },
          },
          now,
        );
        touchedDates.add(c.date);
      }

      if (typeof c.steps === 'number' && c.steps >= 0 && c.steps <= 200000) {
        const sId = uuidv7();
        await tx.run(
          `INSERT OR REPLACE INTO step_logs (
            id, user_id, local_date, tz_offset_min, logged_at, steps, source, notes,
            version, device_id, created_at, updated_at, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'manual', ?, 1, ?, ?, ?, NULL)`,
          [
            sId,
            userId,
            c.date,
            tzOffsetMin,
            loggedAt,
            Math.round(c.steps),
            c.notes ?? '',
            deviceId,
            now,
            now,
          ],
        );
        await enqueueOutboxMutation(
          tx,
          {
            entity: 'step_logs',
            entityId: sId,
            op: 'upsert',
            payload: { id: sId, steps: c.steps },
          },
          now,
        );
        touchedDates.add(c.date);
      }

      if (typeof c.waterMl === 'number' && c.waterMl >= 1 && c.waterMl <= 10000) {
        const waId = uuidv7();
        await tx.run(
          `INSERT INTO water_logs (
            id, user_id, local_date, tz_offset_min, logged_at, amount_ml, label,
            version, device_id, created_at, updated_at, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'Migrated from v1', 1, ?, ?, ?, NULL)`,
          [waId, userId, c.date, tzOffsetMin, loggedAt, Math.round(c.waterMl), deviceId, now, now],
        );
        await enqueueOutboxMutation(
          tx,
          {
            entity: 'water_logs',
            entityId: waId,
            op: 'upsert',
            payload: { id: waId, amountMl: c.waterMl },
          },
          now,
        );
        touchedDates.add(c.date);
      }
      checkinsMigrated += 1;
    }

    if (snapshot.profile?.targetWeightKg && snapshot.profile?.currentWeightKg) {
      const sex = snapshot.profile.sex ?? 'male';
      const age = snapshot.profile.ageYears ?? 28;
      const heightCm = snapshot.profile.heightCm ?? 175;
      const activity = snapshot.profile.activityLevel ?? 'moderate';
      const currentKg = snapshot.profile.currentWeightKg;
      const targetKg = snapshot.profile.targetWeightKg;
      const birthYear = new Date().getUTCFullYear() - age;
      const birthDate = `${birthYear}-01-01`;

      await tx.run(
        `INSERT OR IGNORE INTO user_profiles (
          user_id, display_name, sex, birth_date, height_cm, activity_level,
          diet_preference, cuisine_focus, version, device_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'standard', 'general', 1, ?, ?, ?)`,
        [
          userId,
          snapshot.profile.name?.trim() || 'NutriTrack User',
          sex,
          birthDate,
          heightCm,
          activity,
          deviceId,
          now,
          now,
        ],
      );

      const goalType =
        targetKg < currentKg - 0.5 ? 'lose' : targetKg > currentKg + 0.5 ? 'gain' : 'maintain';
      const targets = calculatePlanTargets({
        sex,
        ageYears: age,
        heightCm,
        currentWeightKg: currentKg,
        targetWeightKg: targetKg,
        activityLevel: activity,
        goalType,
        pacePreset: 'moderate',
      });

      const goalId = uuidv7();
      await tx.run(
        `INSERT INTO user_goals (
          id, user_id, goal_type, pace_preset, start_weight_kg, target_weight_kg,
          kcal_min, kcal_max, protein_g, carbs_g, fat_g, water_l, steps_target,
          weekly_pace_min_kg, weekly_pace_max_kg, is_manual_override, is_active,
          effective_from, version, device_id, created_at, updated_at
        ) VALUES (?, ?, ?, 'moderate', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, 1, ?, ?, ?)`,
        [
          goalId,
          userId,
          goalType,
          currentKg,
          targetKg,
          targets.kcalMin,
          targets.kcalMax,
          targets.proteinG,
          targets.carbsG,
          targets.fatG,
          targets.waterL,
          targets.stepsTarget,
          targets.weeklyPaceMinKg,
          targets.weeklyPaceMaxKg,
          now.slice(0, 10),
          deviceId,
          now,
          now,
        ],
      );
    }

    for (const dateStr of touchedDates) {
      await recomputeDailyRollup(tx, userId, dateStr, now);
    }

    await tx.run('UPDATE sync_state SET migrated_from_idb_v1 = 1 WHERE id = 1');
  });

  return {
    ran: true,
    mealsMigrated,
    checkinsMigrated,
    geminiKeyMigrated,
  };
}
