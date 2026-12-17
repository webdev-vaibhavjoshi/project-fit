/**
 * @file 3-tab Excel (.xlsx) exporter (lazy-loaded write-excel-file), JSON backup exporter, and Gemini verifier.
 */
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { Cell, Row } from 'write-excel-file/universal-single-thread';
import type { NutriTrackBackupPayload } from '../repositories/data-backup-repository';

export interface ThreeTabWorkbookResult {
  SheetNames: ['Daily Summary', 'Meal Log', 'Weight Log'];
  buffer: ArrayBuffer;
}

function toHeaderRow(headers: string[]): Row {
  return headers.map((header) => ({ value: header, type: String, fontWeight: 'bold' as const }));
}

function toCell(value: unknown): Cell {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { value, type: Number };
  }
  return { value: String(value ?? ''), type: String };
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

/**
 * Dynamically load write-excel-file and build a 3-sheet Excel workbook across unlimited days.
 */
export async function buildThreeTabWorkbook(
  snapshot: NutriTrackBackupPayload,
): Promise<ThreeTabWorkbookResult> {
  const { default: writeXlsxFile } = await import('write-excel-file/universal-single-thread');

  const summaryRows: Row[] = [
    toHeaderRow([
      'Date',
      'Meals',
      'Calories (kcal)',
      'Protein (g)',
      'Carbs (g)',
      'Fat (g)',
      'Water (L)',
      'Weight (kg)',
      'Steps',
    ]),
    ...snapshot.rollups.map((r) => [
      toCell(r['local_date']),
      toCell(Number(r['meals_count'] ?? 0)),
      toCell(Number(r['total_kcal'] ?? 0)),
      toCell(Number(r['protein_g'] ?? 0)),
      toCell(Number(r['carbs_g'] ?? 0)),
      toCell(Number(r['fat_g'] ?? 0)),
      toCell(Number(((Number(r['water_ml']) || 0) / 1000).toFixed(2))),
      toCell(r['weight_kg'] === null || r['weight_kg'] === undefined ? '' : Number(r['weight_kg'])),
      toCell(Number(r['steps'] ?? 0)),
    ]),
  ];

  const mealRows: Row[] = [
    toHeaderRow([
      'Date',
      'Category',
      'Meal',
      'Calories',
      'Protein (g)',
      'Carbs (g)',
      'Fat (g)',
      'Source',
    ]),
    ...snapshot.meals.map((m) => [
      toCell(m['local_date']),
      toCell(m['slot']),
      toCell(m['title']),
      toCell(Number(m['total_kcal'] ?? 0)),
      toCell(Number(m['total_protein_g'] ?? 0)),
      toCell(Number(m['total_carbs_g'] ?? 0)),
      toCell(Number(m['total_fat_g'] ?? 0)),
      toCell(m['source']),
    ]),
  ];

  const weightRows: Row[] = [
    toHeaderRow(['Date', 'Weight (kg)', 'Notes']),
    ...snapshot.weightLogs.map((w) => [
      toCell(w['local_date']),
      toCell(Number(w['weight_kg'] ?? 0)),
      toCell(w['notes'] ?? ''),
    ]),
  ];

  const buffer = await writeXlsxFile([
    { sheet: 'Daily Summary', data: summaryRows },
    { sheet: 'Meal Log', data: mealRows },
    { sheet: 'Weight Log', data: weightRows },
  ]).toArrayBuffer();

  return {
    SheetNames: ['Daily Summary', 'Meal Log', 'Weight Log'],
    buffer,
  };
}

/**
 * Export 3-tab `.xlsx` file cleanly on Android (Filesystem + Share) or Web download.
 */
export async function exportThreeTabExcel(snapshot: NutriTrackBackupPayload): Promise<void> {
  const wb = await buildThreeTabWorkbook(snapshot);
  const fileName = `NutriTrack_Log_${new Date().toISOString().slice(0, 10)}.xlsx`;

  if (Capacitor.isNativePlatform()) {
    const saved = await Filesystem.writeFile({
      path: fileName,
      data: arrayBufferToBase64(wb.buffer),
      directory: Directory.Cache,
    });
    await Share.share({
      title: 'NutriTrack Excel Export',
      url: saved.uri,
      dialogTitle: 'Save or share Excel log',
    });
    return;
  }

  const blob = new Blob([wb.buffer], {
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
