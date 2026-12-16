export type MealCategory = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
export type AddModalTab = 'meal' | 'water' | 'steps' | 'weight';
export type ThemeMode = 'light' | 'dark';

export type SummaryCardId =
  | 'nutrition'
  | 'water'
  | 'weight'
  | 'steps_days'
  | 'averages'
  | 'calories_chart'
  | 'rollup';

export type SummaryCardSize = 'compact' | 'normal' | 'large';

export interface SummaryCardConfig {
  id: SummaryCardId;
  label: string;
  visible: boolean;
  collapsed: boolean;
  size: SummaryCardSize;
}

export type ToastVariant = 'success' | 'info' | 'warning' | 'error';

export interface ToastMessage {
  id: string;
  text: string;
  variant: ToastVariant;
}

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  category: MealCategory;
  meal: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  createdAt: number;
}

export interface DailyCheckin {
  date: string; // YYYY-MM-DD (single entry per day)
  weightKg: number | null;
  dailySteps: number | null;
  waterL: number | null;
  notes: string;
  updatedAt: number;
}

export interface UserProfile {
  targetWeightKg: number;
  theme: ThemeMode;
  onboardingDone: boolean;
  summaryLayout: SummaryCardConfig[];
}

export interface NutritionTargets {
  kcalMin: number;
  kcalMax: number;
  proteinGoal: number;
  proteinMin: number;
  proteinMax: number;
  carbsGoal: number;
  fatGoal: number;
  targetWeightKg: number;
  weeklyLossMinKg: number;
  weeklyLossMaxKg: number;
  targetSteps: number;
  waterGoalL: number;
}

export interface GeminiSettings {
  apiKey: string;
  model: string;
}

export interface DailySummaryRow {
  date: string;
  mealsCount: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  weightKg: number | null;
  steps: number | null;
  waterL: number | null;
  notes: string;
  statusKind: 'ok' | 'under' | 'over';
  statusDelta: number;
}

export interface PeriodAverages {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  steps: number;
  waterL: number;
}

export interface AppBackup {
  version: 1;
  exportedAt: string;
  meals: MealEntry[];
  checkins: DailyCheckin[];
  profile: UserProfile;
}
