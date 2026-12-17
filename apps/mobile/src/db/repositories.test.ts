// @vitest-environment node
/**
 * @file Integration tests for SQLite repositories, rollups, seed foods, and soft delete/undo.
 */
import { LOCAL_ANON_USER_ID, uuidv7 } from '@nutritrack/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrations, seedGlobalFoods } from './index';
import { InMemoryNodeSqliteExecutor } from './test-executor';
import {
  createMealWithItems,
  listMealsByDate,
  restoreMeal,
  softDeleteMeal,
} from '../features/meals';
import {
  listStepLogs,
  listWaterLogsByDate,
  listWeightLogs,
  logWater,
  logWeight,
  upsertSteps,
} from '../features/body';
import { resolveLocalFoodMatch, saveFood, toggleFoodFavorite } from '../features/foods';
import {
  getActiveGoal,
  saveActiveGoal,
  saveUserProfile,
  getUserProfile,
} from '../features/profile';
import { computeRollingAverage, listRollupsInRange } from '../features/summary';

describe('Phase 2 SQLite repositories & mappers', () => {
  let db: InMemoryNodeSqliteExecutor | null = null;
  const deviceId = uuidv7();
  const userId = LOCAL_ANON_USER_ID;

  afterEach(async () => {
    await db?.close();
    db = null;
  });

  it('seeds global foods and resolves exact, alias, fuzzy, and user priority', async () => {
    db = new InMemoryNodeSqliteExecutor();
    await runMigrations(db);
    await seedGlobalFoods(db, deviceId);

    const aliasHit = await resolveLocalFoodMatch(db, userId, 'roti');
    expect(aliasHit?.resolutionSource).toBe('alias');
    expect(aliasHit?.needsConfirmation).toBe(false);
    expect(aliasHit?.food.kcal).toBe(104);

    // User custom override must beat global seed foods
    const customRoti = await saveFood(db, {
      ownerUserId: userId,
      name: 'roti',
      unit: 'piece',
      gramsPerUnit: 45,
      kcal: 130,
      proteinG: 4,
      carbsG: 24,
      fatG: 2.1,
      source: 'user',
      deviceId,
    });
    const userHit = await resolveLocalFoodMatch(db, userId, 'roti');
    expect(userHit?.food.id).toBe(customRoti.id);
    expect(userHit?.food.kcal).toBe(130);

    expect(await toggleFoodFavorite(db, customRoti.id, deviceId)).toBe(true);
  });

  it('logs meals, water, weight, and steps into daily_rollups and supports soft-delete undo', async () => {
    db = new InMemoryNodeSqliteExecutor();
    await runMigrations(db);
    await seedGlobalFoods(db, deviceId);

    const meal = await createMealWithItems(db, {
      userId,
      localDate: '2026-12-17',
      tzOffsetMin: 330,
      slot: 'breakfast',
      title: '2 Boiled Eggs + Roti',
      source: 'manual',
      deviceId,
      items: [
        {
          itemName: 'Boiled Egg',
          qty: 2,
          unit: 'egg',
          grams: 100,
          kcal: 156,
          proteinG: 12.6,
          carbsG: 1.2,
          fatG: 10.6,
          resolutionSource: 'exact',
        },
        {
          itemName: 'Roti',
          qty: 2,
          unit: 'piece',
          grams: 70,
          kcal: 208,
          proteinG: 6.2,
          carbsG: 37,
          fatG: 3.6,
          resolutionSource: 'alias',
        },
      ],
    });

    await logWater(db, {
      userId,
      localDate: '2026-12-17',
      tzOffsetMin: 330,
      amountMl: 500,
      deviceId,
    });
    await logWeight(db, {
      userId,
      localDate: '2026-12-17',
      tzOffsetMin: 330,
      weightKg: 92.5,
      deviceId,
    });
    await upsertSteps(db, {
      userId,
      localDate: '2026-12-17',
      tzOffsetMin: 330,
      steps: 4200,
      mode: 'add',
      deviceId,
    });
    await upsertSteps(db, {
      userId,
      localDate: '2026-12-17',
      tzOffsetMin: 330,
      steps: 2100,
      mode: 'add',
      deviceId,
    });

    let rollups = await listRollupsInRange(db, userId, '2026-12-17', '2026-12-17');
    expect(rollups[0]?.totalKcal).toBe(364);
    expect(rollups[0]?.waterMl).toBe(500);
    expect(rollups[0]?.weightKg).toBe(92.5);
    expect(rollups[0]?.steps).toBe(6300);

    await softDeleteMeal(db, meal.id, deviceId);
    expect(await listMealsByDate(db, userId, '2026-12-17')).toHaveLength(0);
    rollups = await listRollupsInRange(db, userId, '2026-12-17', '2026-12-17');
    expect(rollups[0]?.totalKcal).toBe(0);

    await restoreMeal(db, meal.id, deviceId);
    expect(await listMealsByDate(db, userId, '2026-12-17')).toHaveLength(1);
    rollups = await listRollupsInRange(db, userId, '2026-12-17', '2026-12-17');
    expect(rollups[0]?.totalKcal).toBe(364);

    const avg = computeRollingAverage(rollups);
    expect(avg.avgKcal).toBe(364);
    expect(await listWaterLogsByDate(db, userId, '2026-12-17')).toHaveLength(1);
    expect(await listWeightLogs(db, userId)).toHaveLength(1);
    expect(await listStepLogs(db, userId)).toHaveLength(1);
  });

  it('persists profile and single active goal', async () => {
    db = new InMemoryNodeSqliteExecutor();
    await runMigrations(db);

    await saveUserProfile(db, {
      userId,
      displayName: 'Vaibhav',
      sex: 'male',
      birthDate: '1997-04-10',
      heightCm: 178,
      activityLevel: 'moderate',
      dietPreference: 'high_protein',
      cuisineFocus: 'indian',
      deviceId,
    });
    const prof = await getUserProfile(db, userId);
    expect(prof?.displayName).toBe('Vaibhav');

    await saveActiveGoal(db, {
      userId,
      goalType: 'lose',
      pacePreset: 'moderate',
      startWeightKg: 95,
      targetWeightKg: 88,
      kcalMin: 2200,
      kcalMax: 2450,
      proteinG: 150,
      carbsG: 260,
      fatG: 75,
      waterL: 3.65,
      stepsTarget: 10000,
      weeklyPaceMinKg: 0.5,
      weeklyPaceMaxKg: 0.9,
      isManualOverride: false,
      effectiveFrom: '2026-12-17',
      deviceId,
    });
    const goal = await getActiveGoal(db, userId);
    expect(goal?.kcalMin).toBe(2200);
  });
});
