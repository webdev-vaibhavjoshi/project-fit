import type {
  DailyCheckin,
  DailySummaryRow,
  MealEntry,
  NutritionTargets,
  PeriodAverages,
  UserProfile,
} from '../types/nutrition';

export function getCalorieStatus(kcal: number, minKcal: number, maxKcal: number): {
  kind: 'ok' | 'under' | 'over';
  delta: number;
} {
  if (kcal < minKcal) return { kind: 'under', delta: kcal - minKcal };
  if (kcal > maxKcal) return { kind: 'over', delta: kcal - maxKcal };
  return { kind: 'ok', delta: 0 };
}

/**
 * Real-time weight-only clinical target calculation:
 * Only asks Target Weight (kg); derives everything else from Current Weight (W)
 * and Target Weight (W_target):
 * - Maintenance estimate ~30 kcal/kg (or adjusted weight when W > W_target),
 *   minus ACSM/ISSN 0.5% - 1.0%/wk fat-loss deficit (~1,100 kcal/day per kg/wk),
 *   which yields ~22-24 kcal/kg (or maintenance when W <= W_target).
 * - Protein (ISSN): 1.6 - 2.0 g/kg anchored to refWeight = min(W, targetWeightKg) (mid 1.8 g/kg).
 * - Fat (AMDR): 28% of midpoint target kcal / 9 kcal/g.
 * - Carbs (AMDR): remaining kcal / 4 kcal/g.
 * - Water: 35 mL/kg of current weight W -> liters.
 * - Steps: 7,500 - 11,500 steps/day scaled gently by current weight & goal gap (NEAT).
 */
export function calculateTargetsFromWeight(
  currentWeightKg: number,
  profile: UserProfile,
): NutritionTargets {
  const w = Math.max(35, currentWeightKg || profile.targetWeightKg);
  const targetW = Math.max(35, profile.targetWeightKg);

  // Weekly loss pace: 0.5% - 1.0% of current weight per week (0 when at/below goal)
  const isCutting = w > targetW + 0.25;
  const weeklyLossMinKg = isCutting ? Number((0.005 * w).toFixed(2)) : 0;
  const weeklyLossMaxKg = isCutting ? Number((0.01 * w).toFixed(2)) : 0;

  // Clinical weight-based calorie target (floor 1,400 kcal)
  const kcalMin = isCutting
    ? Math.max(1400, Math.round(22 * w))
    : Math.max(1500, Math.round(28 * w));
  const kcalMax = isCutting
    ? Math.max(kcalMin + 150, Math.round(24 * w))
    : Math.max(kcalMin + 200, Math.round(31 * w));

  const midKcal = Math.round((kcalMin + kcalMax) / 2);

  // ISSN protein retention anchored to target weight (avoids over-scaling with excess fat mass)
  const refWeight = Math.min(w, targetW);
  const proteinMin = Math.round(1.6 * refWeight);
  const proteinMax = Math.round(2.0 * refWeight);
  const proteinGoal = Math.round(1.8 * refWeight);

  // AMDR Fat (28% of midpoint kcal) & Carbs (remaining kcal)
  const fatGoal = Math.round((0.28 * midKcal) / 9);
  const remainingKcal = Math.max(200, midKcal - proteinGoal * 4 - fatGoal * 9);
  const carbsGoal = Math.round(remainingKcal / 4);

  // Clinical hydration: 35 mL per kg of current body weight
  const waterGoalL = Number((0.035 * w).toFixed(2));

  // Evidence-based daily step goal (7,500 maintenance; 8,500 - 11,500 for fat-loss NEAT)
  const targetSteps = isCutting
    ? Math.min(12000, Math.max(8000, Math.round((w * 100) / 100) * 100))
    : 8000;

  return {
    kcalMin,
    kcalMax,
    proteinGoal,
    proteinMin,
    proteinMax,
    carbsGoal,
    fatGoal,
    targetWeightKg: targetW,
    weeklyLossMinKg,
    weeklyLossMaxKg,
    targetSteps,
    waterGoalL,
  };
}

export function getLatestWeight(checkins: DailyCheckin[], fallbackWeight = 104.25): number {
  const sorted = [...checkins]
    .filter((c) => typeof c.weightKg === 'number' && !Number.isNaN(c.weightKg))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length === 0) return fallbackWeight;
  return sorted[sorted.length - 1].weightKg as number;
}

export function computeDailyRollups(
  meals: MealEntry[],
  checkins: DailyCheckin[],
  targets: NutritionTargets,
): DailySummaryRow[] {
  const dateSet = new Set<string>();
  for (const m of meals) if (m.date) dateSet.add(m.date);
  for (const c of checkins) if (c.date) dateSet.add(c.date);

  const checkinMap = new Map<string, DailyCheckin>();
  for (const c of checkins) checkinMap.set(c.date, c);

  const mealBuckets = new Map<string, MealEntry[]>();
  for (const m of meals) {
    const arr = mealBuckets.get(m.date) ?? [];
    arr.push(m);
    mealBuckets.set(m.date, arr);
  }

  const dates = Array.from(dateSet).sort((a, b) => a.localeCompare(b));

  return dates.map((date) => {
    const dayMeals = mealBuckets.get(date) ?? [];
    const checkin = checkinMap.get(date);
    const calories = Math.round(dayMeals.reduce((s, m) => s + (Number(m.calories) || 0), 0));
    const protein = Math.round(dayMeals.reduce((s, m) => s + (Number(m.protein) || 0), 0));
    const carbs = Math.round(dayMeals.reduce((s, m) => s + (Number(m.carbs) || 0), 0));
    const fat = Math.round(dayMeals.reduce((s, m) => s + (Number(m.fat) || 0), 0));
    const status = getCalorieStatus(calories, targets.kcalMin, targets.kcalMax);

    return {
      date,
      mealsCount: dayMeals.length,
      calories,
      protein,
      carbs,
      fat,
      weightKg: checkin?.weightKg ?? null,
      steps: checkin?.dailySteps ?? null,
      waterL: checkin?.waterL ?? null,
      notes: checkin?.notes ?? '',
      statusKind: status.kind,
      statusDelta: status.delta,
    };
  });
}

export function computePeriodAverages(rows: DailySummaryRow[]): PeriodAverages {
  if (rows.length === 0) {
    return { calories: 0, protein: 0, carbs: 0, fat: 0, steps: 0, waterL: 0 };
  }

  const safeAvg = (nums: Array<number | null>): number => {
    const valid = nums.filter((n): n is number => typeof n === 'number' && !Number.isNaN(n));
    if (valid.length === 0) return 0;
    return valid.reduce((a, b) => a + b, 0) / valid.length;
  };

  const mealDays = rows.filter((r) => r.mealsCount > 0);
  const nutritionSource = mealDays.length > 0 ? mealDays : rows;

  return {
    calories: Math.round(safeAvg(nutritionSource.map((r) => r.calories))),
    protein: Math.round(safeAvg(nutritionSource.map((r) => r.protein))),
    carbs: Math.round(safeAvg(nutritionSource.map((r) => r.carbs))),
    fat: Math.round(safeAvg(nutritionSource.map((r) => r.fat))),
    steps: Math.round(safeAvg(rows.map((r) => r.steps))),
    waterL: Number(safeAvg(rows.map((r) => r.waterL)).toFixed(1)),
  };
}

export function formatShortDay(isoDate: string): string {
  const dt = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' });
}

export function formatDayNumber(isoDate: string): string {
  const dt = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return String(dt.getDate());
}

export function formatFullDate(isoDate: string): string {
  const dt = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
