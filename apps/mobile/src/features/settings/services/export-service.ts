/**
 * @file 3-tab Excel (.xlsx) exporter, JSON backup exporter/importer, and Gemini key verifier.
 */
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import * as XLSX from 'xlsx';
import type { NutriTrackBackupPayload } from '../repositories/data-backup-repository';

/**
 * Build a 3-sheet Excel workbook (`Daily Summary`, `Meal Log`, `Weight Log`) across unlimited days.
 */
export function buildThreeTabWorkbook(snapshot: NutriTrackBackupPayload): XLSX.WorkBook {
  const summaryRows = snapshot.rollups.map((r) => ({
    Date: r['local_date'],
    Meals: r['meals_count'],
    'Calories (kcal)': r['total_kcal'],
    'Protein (g)': r['protein_g'],
    'Carbs (g)': r['carbs_g'],
    'Fat (g)': r['fat_g'],
    'Water (L)': Number(((Number(r['water_ml']) || 0) / 1000).toFixed(2)),
    'Weight (kg)': r['weight_kg'] ?? '',
    Steps: r['steps'],
  }));

  const mealRows = snapshot.meals.map((m) => ({
    Date: m['local_date'],
    Category: m['slot'],
    Meal: m['title'],
    Calories: m['total_kcal'],
    'Protein (g)': m['total_protein_g'],
    'Carbs (g)': m['total_carbs_g'],
    'Fat (g)': m['total_fat_g'],
    Source: m['source'],
  }));

  const weightRows = snapshot.weightLogs.map((w) => ({
    Date: w['local_date'],
    'Weight (kg)': w['weight_kg'],
    Notes: w['notes'] ?? '',
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Daily Summary');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mealRows), 'Meal Log');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(weightRows), 'Weight Log');
  return wb;
}

/**
 * Export 3-tab `.xlsx` file cleanly on Android (Filesystem + Share) or Web download.
 */
export async function exportThreeTabExcel(snapshot: NutriTrackBackupPayload): Promise<void> {
  const wb = buildThreeTabWorkbook(snapshot);
  const fileName = `NutriTrack_Log_${new Date().toISOString().slice(0, 10)}.xlsx`;

  if (Capacitor.isNativePlatform()) {
    const base64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }) as string;
    const saved = await Filesystem.writeFile({
      path: fileName,
      data: base64,
      directory: Directory.Cache,
    });
    await Share.share({
      title: 'NutriTrack Excel Export',
      url: saved.uri,
      dialogTitle: 'Save or share Excel log',
    });
    return;
  }

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * Download or share JSON snapshot (secrets & Gemini key strictly excluded).
 */
export async function exportJsonBackupFile(snapshot: NutriTrackBackupPayload): Promise<void> {
  const fileName = `nutritrack_backup_${new Date().toISOString().slice(0, 10)}.json`;
  const text = JSON.stringify(snapshot, null, 2);

  if (Capacitor.isNativePlatform()) {
    const saved = await Filesystem.writeFile({
      path: fileName,
      data: btoa(unescape(encodeURIComponent(text))),
      directory: Directory.Cache,
    });
    await Share.share({
      title: 'NutriTrack Backup JSON',
      url: saved.uri,
    });
    return;
  }

  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * Verify a Google AI Studio Gemini API key via a tiny zero-cost token prompt.
 */
export async function testGeminiConnection(
  apiKey: string,
  model = 'gemini-2.5-flash-lite',
): Promise<boolean> {
  if (!apiKey.trim()) return false;
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}?key=${encodeURIComponent(apiKey.trim())}`,
  );
  return res.ok;
}
