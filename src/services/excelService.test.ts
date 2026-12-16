import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parseImportedFile } from './excelService';
import { findOfflineMealMatch } from './geminiService';
import { DEFAULT_PROFILE } from '../db/storage';
import type { MealEntry } from '../types/nutrition';

describe('Excel import & offline meal lookup', () => {
  it('parses Meal Log and Weight Log sheets with Excel serial dates', async () => {
    const wb = XLSX.utils.book_new();
    const mealSheet = XLSX.utils.aoa_to_sheet([
      ['Date', 'Category', 'Meal', 'Calories', 'Protein (g)', 'Carbs (g)', 'Fat (g)'],
      [46371, 'Breakfast', '2 bhakhri', 340, 8, 50, 12],
      [46371, 'Lunch', '1 tiffin bowl dum aloo sabji', 320, 5, 34, 18],
    ]);
    const weightSheet = XLSX.utils.aoa_to_sheet([
      ['Date', 'Weight (kg)', 'Notes', 'Daily Steps', 'Target Steps'],
      [46371, 104.25, 'Starting weight', 7000, 10300],
      [46371, '', '', 6522, 10300],
    ]);
    XLSX.utils.book_append_sheet(wb, mealSheet, 'Meal Log');
    XLSX.utils.book_append_sheet(wb, weightSheet, 'Weight Log');

    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
    const mockFile = {
      name: 'Daily Food & Nutrition Log.xlsx',
      arrayBuffer: async () => buf,
      text: async () => '',
    } as unknown as File;

    const restored = await parseImportedFile(mockFile, DEFAULT_PROFILE);
    expect(restored.meals).toHaveLength(2);
    expect(restored.meals[0].date).toBe('2026-12-15');
    expect(restored.meals[0].calories).toBe(340);
    expect(restored.checkins).toHaveLength(1);
    expect(restored.checkins[0].weightKg).toBe(104.25);
    expect(restored.checkins[0].dailySteps).toBe(6522);
    expect(restored.checkins[0].notes).toBe('Starting weight');
  });

  it('matches previously logged meals offline without API calls', () => {
    const history: MealEntry[] = [
      {
        id: '1',
        date: '2026-12-15',
        category: 'Breakfast',
        meal: '2 medium besan chilla',
        calories: 300,
        protein: 14,
        carbs: 36,
        fat: 11,
        createdAt: 1,
      },
    ];
    const match = findOfflineMealMatch('besan chilla', history);
    expect(match).not.toBeNull();
    expect(match?.calories).toBe(300);
    expect(match?.source).toBe('saved');
  });
});
