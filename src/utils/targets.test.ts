import { describe, expect, it } from 'vitest';
import {
  calculateTargetsFromWeight,
  computeDailyRollups,
  computePeriodAverages,
  getCalorieStatus,
} from './targets';
import { DEFAULT_PROFILE } from '../db/storage';
import type { DailyCheckin, MealEntry } from '../types/nutrition';

describe('Weight-only real-time target calculation & rollups', () => {
  it('auto-calculates all targets from current weight and target weight only', () => {
    const heavier = calculateTargetsFromWeight(104.25, DEFAULT_PROFILE);
    const lighter = calculateTargetsFromWeight(92.0, DEFAULT_PROFILE);

    expect(heavier.kcalMin).toBeLessThan(heavier.kcalMax);
    expect(lighter.kcalMin).toBeLessThan(heavier.kcalMin);
    expect(lighter.waterGoalL).toBeLessThan(heavier.waterGoalL);
    expect(heavier.proteinGoal).toBe(Math.round(1.8 * 90));
    expect(heavier.targetSteps).toBeGreaterThanOrEqual(8000);
    expect(lighter.weeklyLossMaxKg).toBeCloseTo(0.92, 2);
  });

  it('classifies calorie adherence and computes deltas accurately', () => {
    expect(getCalorieStatus(2300, 2266, 2472)).toEqual({ kind: 'ok', delta: 0 });
    expect(getCalorieStatus(1565, 2266, 2472)).toEqual({ kind: 'under', delta: -701 });
    expect(getCalorieStatus(2620, 2266, 2472)).toEqual({ kind: 'over', delta: 148 });
  });

  it('scales cleanly beyond 50+ days and computes custom range averages', () => {
    const targets = calculateTargetsFromWeight(100, DEFAULT_PROFILE);
    const meals: MealEntry[] = [];
    const checkins: DailyCheckin[] = [];

    for (let i = 0; i < 65; i++) {
      const dt = new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10);
      meals.push({
        id: `m-${i}`,
        date: dt,
        category: 'Lunch',
        meal: `Meal ${i}`,
        calories: 2100 + (i % 5) * 80,
        protein: 150,
        carbs: 210,
        fat: 65,
        createdAt: i,
      });
      if (i % 2 === 0) {
        checkins.push({
          date: dt,
          weightKg: 105 - i * 0.08,
          dailySteps: 9000,
          waterL: 3.5,
          notes: '',
          updatedAt: i,
        });
      }
    }

    const rollups = computeDailyRollups(meals, checkins, targets);
    expect(rollups).toHaveLength(65);

    const customSlice = rollups.slice(10, 25);
    const avg = computePeriodAverages(customSlice);
    expect(avg.calories).toBeGreaterThan(2000);
    expect(avg.steps).toBe(9000);
    expect(avg.waterL).toBe(3.5);
  });
});
