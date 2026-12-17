/**
 * @file Clinical nutrition math (Mifflin-St Jeor + safety rails), food key normalization,
 * fuzzy matching, and Atwater macro plausibility validation.
 */

export type BiologicalSex = 'male' | 'female' | 'other';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very_active';
export type GoalType = 'lose' | 'maintain' | 'gain';
export type PacePreset = 'gentle' | 'moderate' | 'faster' | 'custom';

export interface PlanCalculationInput {
  sex: BiologicalSex;
  ageYears: number;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
  goalType: GoalType;
  pacePreset: PacePreset;
}

export interface CalculatedPlanTargets {
  bmrKcal: number;
  tdeeKcal: number;
  kcalMin: number;
  kcalMax: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterL: number;
  stepsTarget: number;
  weeklyPaceMinKg: number;
  weeklyPaceMaxKg: number;
  targetBmi: number;
  floorApplied: boolean;
  paceWarning: boolean;
  lowBmiWarning: boolean;
}

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very_active: 1.725,
};

const ACTIVITY_STEP_GOALS: Record<ActivityLevel, number> = {
  sedentary: 7500,
  light: 9000,
  moderate: 10400,
  very_active: 12000,
};

/**
 * Compute age in whole years from an ISO YYYY-MM-DD birth date relative to today.
 */
export function computeAgeYears(birthDateIso: string, now: Date = new Date()): number {
  const parts = birthDateIso.split('-').map((n) => Number.parseInt(n, 10));
  const year = parts[0] ?? 1995;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  let age = now.getUTCFullYear() - year;
  const mDiff = now.getUTCMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < day)) {
    age -= 1;
  }
  return Math.max(0, age);
}

/**
 * Calculate personalized nutrition, hydration, activity, and pace targets using
 * Mifflin-St Jeor + activity multipliers + clinical safety rails.
 */
export function calculatePlanTargets(input: PlanCalculationInput): CalculatedPlanTargets {
  const w = Math.max(25, input.currentWeightKg);
  const h = Math.max(90, input.heightCm);
  const age = Math.max(18, Math.min(110, input.ageYears));
  const targetW = Math.max(25, input.targetWeightKg);

  const sexOffset = input.sex === 'male' ? 5 : input.sex === 'female' ? -161 : -78;
  const bmrKcal = Math.round(10 * w + 6.25 * h - 5 * age + sexOffset);
  const tdeeKcal = Math.round(bmrKcal * ACTIVITY_MULTIPLIERS[input.activityLevel]);
  const floorKcal = input.sex === 'male' ? 1500 : 1200;

  let weeklyPaceMinKg = 0;
  let weeklyPaceMaxKg = 0;
  let rawMinKcal = tdeeKcal - 100;
  let rawMaxKcal = tdeeKcal + 100;
  let paceWarning = false;

  if (input.goalType === 'lose') {
    if (input.pacePreset === 'gentle') {
      weeklyPaceMinKg = 0.25;
      weeklyPaceMaxKg = 0.5;
    } else if (input.pacePreset === 'faster') {
      weeklyPaceMinKg = Number((0.01 * w).toFixed(2));
      weeklyPaceMaxKg = Number((0.012 * w).toFixed(2));
      paceWarning = true;
    } else {
      weeklyPaceMinKg = Number((0.005 * w).toFixed(2));
      weeklyPaceMaxKg = Number((0.01 * w).toFixed(2));
    }

    // 7,700 kcal per kg of adipose tissue -> 1,100 kcal/day per kg/week
    const deficitLow = Math.round(weeklyPaceMinKg * 1100);
    const deficitHigh = Math.round(weeklyPaceMaxKg * 1100);
    rawMinKcal = tdeeKcal - deficitHigh;
    rawMaxKcal = tdeeKcal - deficitLow;
  } else if (input.goalType === 'gain') {
    weeklyPaceMinKg = 0.2;
    weeklyPaceMaxKg = 0.35;
    rawMinKcal = tdeeKcal + 220;
    rawMaxKcal = tdeeKcal + 385;
  }

  const floorApplied = rawMinKcal < floorKcal;
  const kcalMin = Math.max(floorKcal, Math.round(rawMinKcal));
  const kcalMax = Math.max(kcalMin + 150, Math.round(rawMaxKcal));
  const midKcal = Math.round((kcalMin + kcalMax) / 2);

  // Anchor protein to min(current, target) during weight loss to avoid overshooting on high BMI
  const proteinRefKg = input.goalType === 'lose' ? Math.min(w, targetW) : w;
  const proteinFactor = input.goalType === 'maintain' ? 1.6 : 1.8;
  const proteinG = Math.max(40, Math.round(proteinRefKg * proteinFactor));

  const fatG = Math.max(25, Math.round((midKcal * 0.28) / 9));
  const remainingKcal = Math.max(200, midKcal - proteinG * 4 - fatG * 9);
  const carbsG = Math.max(50, Math.round(remainingKcal / 4));

  const waterL = Number((w * 0.035).toFixed(2));
  const stepsTarget = ACTIVITY_STEP_GOALS[input.activityLevel];

  const heightM = h / 100;
  const targetBmi = Number((targetW / (heightM * heightM)).toFixed(1));
  const lowBmiWarning = input.goalType === 'lose' && targetBmi < 18.5;

  return {
    bmrKcal,
    tdeeKcal,
    kcalMin,
    kcalMax,
    proteinG,
    carbsG,
    fatG,
    waterL,
    stepsTarget,
    weeklyPaceMinKg,
    weeklyPaceMaxKg,
    targetBmi,
    floorApplied,
    paceWarning,
    lowBmiWarning,
  };
}

/**
 * Compute walking distance, active burn, active minutes, and total daily burn from steps.
 */
export function calculateStepMetrics(
  steps: number,
  currentWeightKg: number,
  tdeeBaseKcal = 2294,
): {
  distanceKm: number;
  activeMin: number;
  activeBurnKcal: number;
  totalBurnKcal: number;
} {
  const safeSteps = Math.max(0, Math.round(steps));
  const safeWeight = Math.max(25, currentWeightKg);
  const activeBurnKcal = Math.round(safeSteps * 0.04 * (safeWeight / 70));
  return {
    distanceKm: Number((safeSteps * 0.00076).toFixed(2)),
    activeMin: Math.round(safeSteps / 100),
    activeBurnKcal,
    totalBurnKcal: Math.round(tdeeBaseKcal + activeBurnKcal),
  };
}

/**
 * Validate AI-returned per-unit nutrition against Atwater factors (4P + 4C + 9F).
 * Rejects negative values, single-unit spikes > 2500 kcal, or >30% mismatch.
 */
export function isPlausibleFoodNutrition(item: {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}): boolean {
  if (item.kcal < 0 || item.proteinG < 0 || item.carbsG < 0 || item.fatG < 0 || item.kcal > 2500) {
    return false;
  }
  const atwater = 4 * item.proteinG + 4 * item.carbsG + 9 * item.fatG;
  const maxRef = Math.max(item.kcal, atwater);
  if (maxRef === 0) return true;
  const tolerance = Math.max(60, 0.3 * maxRef);
  return Math.abs(item.kcal - atwater) <= tolerance;
}

/**
 * Normalize a food name or alias for deterministic exact/fuzzy lookup.
 */
export function normalizeFoodKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Compute Dice bigram similarity in [0, 1] between two normalized strings.
 */
export function foodNameSimilarity(aRaw: string, bRaw: string): number {
  const a = normalizeFoodKey(aRaw);
  const b = normalizeFoodKey(bRaw);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;

  const bigramsA = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) ?? 0) + 1);
  }
  let matches = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const count = bigramsA.get(bg) ?? 0;
    if (count > 0) {
      bigramsA.set(bg, count - 1);
      matches++;
    }
  }
  return (2 * matches) / (a.length - 1 + (b.length - 1));
}
