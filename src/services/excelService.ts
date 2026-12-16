import * as XLSX from 'xlsx';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type {
  AppBackup,
  DailyCheckin,
  DailySummaryRow,
  MealCategory,
  MealEntry,
  NutritionTargets,
  PeriodAverages,
  UserProfile,
} from '../types/nutrition';

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function saveOrShareFile(bytes: Uint8Array | string, filename: string, mime: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const base64Data = typeof bytes === 'string'
      ? btoa(unescape(encodeURIComponent(bytes)))
      : uint8ToBase64(bytes);
    const written = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title: filename,
      url: written.uri,
      dialogTitle: `Save or share ${filename}`,
    });
    return;
  }

  const part: BlobPart = typeof bytes === 'string' ? bytes : new Uint8Array(bytes);
  downloadBlob(new Blob([part], { type: mime }), filename);
}

export async function exportWorkbookXlsx(
  rollups: DailySummaryRow[],
  meals: MealEntry[],
  checkins: DailyCheckin[],
  targets: NutritionTargets,
  sevenDay: PeriodAverages,
): Promise<void> {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Daily Summary (matching user's workbook structure, unlimited rows)
  const latest = rollups[rollups.length - 1];
  const firstWeightRow = rollups.find((r) => typeof r.weightKg === 'number');
  const latestWeightRow = [...rollups].reverse().find((r) => typeof r.weightKg === 'number');
  const weightChange =
    firstWeightRow?.weightKg != null && latestWeightRow?.weightKg != null
      ? Number((latestWeightRow.weightKg - firstWeightRow.weightKg).toFixed(2))
      : 0;

  const summaryRows: Array<Array<string | number>> = [
    ['Daily Food & Nutrition Summary'],
    ['Track daily nutrition totals, 7-day averages, calorie target adherence, and daily body weight.'],
    [],
    [
      'Daily Calorie Goal',
      'Total Days Logged',
      '7-Day Avg Calories',
      '7-Day Avg Protein (g)',
      '7-Day Avg Carbs (g)',
      '7-Day Avg Fat (g)',
      'Latest Day vs Target',
      'Latest Weight (kg)',
      'Total Weight Change (kg)',
      'Target Weight (kg)',
      'Remaining to Target Weight (kg)',
      'Protein Goal (g)',
      'Carbs Goal (g)',
      'Fat Goal (g)',
      'Calorie Range (kcal)',
      'Protein Range (g)',
      'Target Steps',
      'Water Goal (L)',
      'Weekly Loss Goal (kg/wk)',
      '7-Day Avg Steps',
      '7-Day Avg Water (L)',
    ],
    [
      targets.kcalMin,
      rollups.length,
      sevenDay.calories,
      sevenDay.protein,
      sevenDay.carbs,
      sevenDay.fat,
      latest ? latest.calories - targets.kcalMin : 0,
      latestWeightRow?.weightKg ?? '',
      weightChange,
      targets.targetWeightKg,
      latestWeightRow?.weightKg != null
        ? Number((latestWeightRow.weightKg - targets.targetWeightKg).toFixed(2))
        : '',
      targets.proteinGoal,
      targets.carbsGoal,
      targets.fatGoal,
      `${targets.kcalMin} - ${targets.kcalMax}`,
      `${targets.proteinMin} - ${targets.proteinMax}`,
      targets.targetSteps,
      targets.waterGoalL,
      `${targets.weeklyLossMinKg} - ${targets.weeklyLossMaxKg}`,
      sevenDay.steps,
      sevenDay.waterL,
    ],
    [],
    [
      'Date',
      'Meals Logged',
      'Total Calories',
      'Total Protein (g)',
      'Total Carbs (g)',
      'Total Fat (g)',
      'Status vs Target',
      'Weight (kg)',
      'Steps',
      'Water (L)',
      'Steps vs Target',
    ],
    ...rollups.map((r) => [
      r.date,
      r.mealsCount,
      r.calories,
      r.protein,
      r.carbs,
      r.fat,
      r.calories - targets.kcalMin,
      r.weightKg ?? '',
      r.steps ?? '',
      r.waterL ?? '',
      r.steps != null ? r.steps - targets.targetSteps : '',
    ]),
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Daily Summary');

  // Sheet 2: Meal Log
  const mealRows: Array<Array<string | number>> = [
    ['Date', 'Category', 'Meal', 'Calories', 'Protein (g)', 'Carbs (g)', 'Fat (g)'],
    ...[...meals]
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
      .map((m) => [m.date, m.category, m.meal, m.calories, m.protein, m.carbs, m.fat]),
  ];
  const wsMeals = XLSX.utils.aoa_to_sheet(mealRows);
  XLSX.utils.book_append_sheet(wb, wsMeals, 'Meal Log');

  // Sheet 3: Weight Log
  const weightRows: Array<Array<string | number>> = [
    ['Date', 'Weight (kg)', 'Notes', 'Daily Steps', 'Target Steps', 'Water (L)'],
    ...[...checkins]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((c) => [
        c.date,
        c.weightKg ?? '',
        c.notes ?? '',
        c.dailySteps ?? '',
        targets.targetSteps,
        c.waterL ?? '',
      ]),
  ];
  const wsWeight = XLSX.utils.aoa_to_sheet(weightRows);
  XLSX.utils.book_append_sheet(wb, wsWeight, 'Weight Log');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  await saveOrShareFile(
    new Uint8Array(out),
    `Daily_Food_Nutrition_Log_${new Date().toISOString().slice(0, 10)}.xlsx`,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
}

export async function exportJsonBackup(
  meals: MealEntry[],
  checkins: DailyCheckin[],
  profile: UserProfile,
): Promise<void> {
  const payload: AppBackup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    meals,
    checkins,
    profile,
  };
  await saveOrShareFile(
    JSON.stringify(payload, null, 2),
    `nutritrack_backup_${new Date().toISOString().slice(0, 10)}.json`,
    'application/json',
  );
}

function excelDateToIso(val: unknown): string | null {
  if (typeof val === 'number' && val > 20000 && val < 90000) {
    const utcMs = Math.round((val - 25569) * 86400 * 1000);
    return new Date(utcMs).toISOString().slice(0, 10);
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = Date.parse(trimmed);
    if (!Number.isNaN(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  }
  return null;
}

function normalizeMealCat(raw: unknown): MealCategory {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'breakfast') return 'Breakfast';
  if (s === 'lunch') return 'Lunch';
  if (s === 'dinner') return 'Dinner';
  if (s === 'snack') return 'Snack';
  return 'Lunch';
}

export async function parseImportedFile(
  file: File,
  fallbackProfile: UserProfile,
): Promise<AppBackup> {
  if (file.name.toLowerCase().endsWith('.json')) {
    const text = await file.text();
    const parsed = JSON.parse(text) as Partial<AppBackup>;
    if (!Array.isArray(parsed.meals) || !Array.isArray(parsed.checkins)) {
      throw new Error('Invalid backup JSON file.');
    }
    return {
      version: 1,
      exportedAt: parsed.exportedAt ?? new Date().toISOString(),
      meals: parsed.meals,
      checkins: parsed.checkins,
      profile: { ...fallbackProfile, ...(parsed.profile ?? {}) },
    };
  }

  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });

  const meals: MealEntry[] = [];
  const mealSheet = wb.Sheets['Meal Log'];
  if (mealSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(mealSheet);
    rows.forEach((row, idx) => {
      const date = excelDateToIso(row['Date']);
      const mealName = String(row['Meal'] ?? '').trim();
      if (!date || !mealName) return;
      meals.push({
        id: `imp-${Date.now()}-${idx}`,
        date,
        category: normalizeMealCat(row['Category']),
        meal: mealName,
        calories: Math.round(Number(row['Calories']) || 0),
        protein: Math.round(Number(row['Protein (g)']) || 0),
        carbs: Math.round(Number(row['Carbs (g)']) || 0),
        fat: Math.round(Number(row['Fat (g)']) || 0),
        createdAt: Date.now() + idx,
      });
    });
  }

  const checkinMap = new Map<string, DailyCheckin>();
  const weightSheet = wb.Sheets['Weight Log'];
  if (weightSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(weightSheet);
    rows.forEach((row) => {
      const date = excelDateToIso(row['Date']);
      if (!date) return;
      const existing = checkinMap.get(date);
      const wt = row['Weight (kg)'] !== '' && row['Weight (kg)'] != null ? Number(row['Weight (kg)']) : null;
      const steps = row['Daily Steps'] !== '' && row['Daily Steps'] != null ? Math.round(Number(row['Daily Steps'])) : null;
      const water = row['Water (L)'] !== '' && row['Water (L)'] != null ? Number(row['Water (L)']) : null;
      const notes = String(row['Notes'] ?? '').trim();

      checkinMap.set(date, {
        date,
        weightKg: wt ?? existing?.weightKg ?? null,
        dailySteps: steps ?? existing?.dailySteps ?? null,
        waterL: water ?? existing?.waterL ?? null,
        notes: notes || existing?.notes || '',
        updatedAt: Date.now(),
      });
    });
  }

  if (meals.length === 0 && checkinMap.size === 0) {
    throw new Error('No Meal Log or Weight Log entries found in this workbook.');
  }

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    meals,
    checkins: Array.from(checkinMap.values()),
    profile: fallbackProfile,
  };
}
