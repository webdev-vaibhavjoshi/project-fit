import { describe, expect, it } from 'vitest';
import {
  calculatePlanTargets,
  calculateStepMetrics,
  computeAgeYears,
  foodNameSimilarity,
  isPlausibleFoodNutrition,
  normalizeFoodKey,
} from './calculator.js';
import { bytesToUuid, isUuidV7, uuidToBytes, uuidv7 } from '../ids/uuidv7.js';

describe('Nutrition math & safety rails', () => {
  it('computes Mifflin-St Jeor plan with safety rails for edge cases', () => {
    const plan = calculatePlanTargets({
      sex: 'male',
      ageYears: 32,
      heightCm: 176,
      currentWeightKg: 104.25,
      targetWeightKg: 70,
      activityLevel: 'moderate',
      goalType: 'lose',
      pacePreset: 'moderate',
    });
    expect(plan.kcalMin).toBeGreaterThanOrEqual(1500);
    expect(plan.kcalMax).toBeGreaterThan(plan.kcalMin);
    expect(plan.proteinG).toBe(126);
    expect(plan.waterL).toBe(3.65);
    expect(plan.stepsTarget).toBe(10400);
    expect(plan.lowBmiWarning).toBe(false);

    const lowBmi = calculatePlanTargets({
      sex: 'female',
      ageYears: 24,
      heightCm: 175,
      currentWeightKg: 54,
      targetWeightKg: 48,
      activityLevel: 'sedentary',
      goalType: 'lose',
      pacePreset: 'faster',
    });
    expect(lowBmi.floorApplied).toBe(true);
    expect(lowBmi.kcalMin).toBe(1200);
    expect(lowBmi.paceWarning).toBe(true);
    expect(lowBmi.lowBmiWarning).toBe(true);
  });

  it('validates Atwater macro plausibility and rejects outliers', () => {
    expect(isPlausibleFoodNutrition({ kcal: 108, proteinG: 3, carbsG: 15, fatG: 4 })).toBe(true);
    expect(isPlausibleFoodNutrition({ kcal: 900, proteinG: 5, carbsG: 10, fatG: 2 })).toBe(false);
    expect(isPlausibleFoodNutrition({ kcal: -10, proteinG: 5, carbsG: 10, fatG: 2 })).toBe(false);
  });

  it('normalizes food keys and scores fuzzy matches', () => {
    expect(normalizeFoodKey('Wheat Bhakhri (1 pc, 45g)')).toBe('wheat bhakhri');
    expect(foodNameSimilarity('wheat bhakhri', 'Wheat Bhakhri (45g)')).toBe(1);
    expect(foodNameSimilarity('phulka roti', 'phulka')).toBeGreaterThan(0.6);
  });

  it('computes age and step burn metrics', () => {
    expect(computeAgeYears('1994-05-14', new Date('2026-12-17T00:00:00Z'))).toBe(32);
    const steps = calculateStepMetrics(7000, 104.25, 2294);
    expect(steps.distanceKm).toBe(5.32);
    expect(steps.activeMin).toBe(70);
    expect(steps.activeBurnKcal).toBe(417);
  });

  it('generates and round-trips UUIDv7 to BINARY(16)', () => {
    const id = uuidv7();
    expect(isUuidV7(id)).toBe(true);
    expect(bytesToUuid(uuidToBytes(id))).toBe(id);
  });
});
