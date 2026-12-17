/**
 * @file Smart Food Resolver (F-01) implementing NutritionEngine: Local Food DB priority over Gemini AI.
 */
import {
  AppError,
  ErrorCode,
  isPlausibleFoodNutrition,
  normalizeFoodKey,
  type ResolutionSource,
} from '@nutritrack/shared';
import { getOrCreateDeviceId, getSecret } from '../../../lib/keystore';
import { resolveLocalFoodMatch, saveFood } from '../repositories/foods-repository';

export interface ParsedMealSegment {
  rawText: string;
  query: string;
  qty: number;
}

export interface ResolvedMealItemDraft {
  foodId: string | null;
  itemName: string;
  qty: number;
  unit: string;
  gramsPerUnit: number;
  kcalPerUnit: number;
  proteinPerUnit: number;
  carbsPerUnit: number;
  fatPerUnit: number;
  resolutionSource: ResolutionSource;
  similarity: number;
  needsConfirmation: boolean;
  aiFilled: boolean;
}

export interface GeminiEstimatedUnit {
  name: string;
  qty: number;
  unit: string;
  gramsPerUnit: number;
  kcalPerUnit: number;
  proteinPerUnit: number;
  carbsPerUnit: number;
  fatPerUnit: number;
  confidence: number;
}

/**
 * Pluggable AI / resolution interface allowing future on-device LLM swap without UI edits.
 */
export interface NutritionEngine {
  resolveTextMeal(
    text: string,
    userId: string,
    onLocalMatched?: (items: ResolvedMealItemDraft[]) => void,
  ): Promise<ResolvedMealItemDraft[]>;
  analyzePhotoMeal(
    base64Jpeg: string,
    mimeType: string,
    caption: string,
    userId: string,
  ): Promise<ResolvedMealItemDraft[]>;
}

const DEFAULT_MODEL = 'gemini-2.5-flash';
const MODEL_FALLBACK_ORDER = [
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-2.5-flash-lite',
] as const;

/**
 * Parse natural-language meal descriptions into segments with quantity + food name.
 */
export function parseMealSegments(input: string): ParsedMealSegment[] {
  const parts = input
    .split(/,|&|\+|\band\b|\bwith\b/i)
    .map((s) => s.trim())
    .filter(Boolean);

  return parts.map((raw) => {
    const qtyPrefix = raw.match(/^(\d+(?:\.\d+)?)\s*(?:x\s*)?(.+)$/i);
    if (qtyPrefix) {
      const qty = Math.max(0.1, Number(qtyPrefix[1]));
      const rest = qtyPrefix[2]!.trim();
      return { rawText: raw, query: normalizeFoodKey(rest) || rest, qty };
    }
    return { rawText: raw, query: normalizeFoodKey(raw) || raw, qty: 1 };
  });
}

const GEMINI_RESPONSE_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      name: { type: 'STRING' },
      qty: { type: 'NUMBER' },
      unit: { type: 'STRING' },
      gramsPerUnit: { type: 'NUMBER' },
      kcalPerUnit: { type: 'NUMBER' },
      proteinPerUnit: { type: 'NUMBER' },
      carbsPerUnit: { type: 'NUMBER' },
      fatPerUnit: { type: 'NUMBER' },
      confidence: { type: 'NUMBER' },
    },
    required: [
      'name',
      'qty',
      'unit',
      'gramsPerUnit',
      'kcalPerUnit',
      'proteinPerUnit',
      'carbsPerUnit',
      'fatPerUnit',
      'confidence',
    ],
  },
};

/**
 * Resize an uploaded image file to max 768px edge JPEG base64 for fast Gemini Vision upload.
 */
export async function resizeImageFileToJpegBase64(
  file: File,
  maxEdge = 768,
): Promise<{ base64: string; mimeType: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined') {
    const comma = dataUrl.indexOf(',');
    return {
      base64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
      mimeType: file.type || 'image/jpeg',
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, w, h);
      const resizedUrl = canvas.toDataURL('image/jpeg', 0.82);
      const idx = resizedUrl.indexOf(',');
      resolve({ base64: resizedUrl.slice(idx + 1), mimeType: 'image/jpeg' });
    };
    img.onerror = () => {
      const idx = dataUrl.indexOf(',');
      resolve({
        base64: idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl,
        mimeType: file.type || 'image/jpeg',
      });
    };
    img.src = dataUrl;
  });
}

/**
 * Production NutritionEngine: local DB first, Gemini only for unknown items or photos.
 */
export class GeminiNutritionEngine implements NutritionEngine {
  private readonly fetchFn: typeof fetch;

  constructor(fetchFn: typeof fetch = fetch.bind(globalThis)) {
    this.fetchFn = fetchFn;
  }

  public async resolveTextMeal(
    text: string,
    userId: string,
    onLocalMatched?: (items: ResolvedMealItemDraft[]) => void,
  ): Promise<ResolvedMealItemDraft[]> {
    const segments = parseMealSegments(text);
    const matched: ResolvedMealItemDraft[] = [];
    const unknown: ParsedMealSegment[] = [];

    for (const seg of segments) {
      const hit = await resolveLocalFoodMatch(undefined, userId, seg.query);
      if (hit) {
        matched.push({
          foodId: hit.food.id,
          itemName: hit.food.name,
          qty: seg.qty,
          unit: hit.food.unit,
          gramsPerUnit: hit.food.gramsPerUnit,
          kcalPerUnit: hit.food.kcal,
          proteinPerUnit: hit.food.proteinG,
          carbsPerUnit: hit.food.carbsG,
          fatPerUnit: hit.food.fatG,
          resolutionSource: hit.resolutionSource,
          similarity: hit.similarity,
          needsConfirmation: hit.needsConfirmation,
          aiFilled: false,
        });
      } else {
        unknown.push(seg);
      }
    }

    if (matched.length > 0) {
      onLocalMatched?.(matched);
    }

    if (unknown.length === 0) {
      return matched;
    }

    const unknownText = unknown.map((u) => u.rawText).join(', ');
    const prompt = `Break down ONLY these food items into nutritional estimates PER ONE UNIT (qty reflects how many units the user stated). Foods: "${unknownText}". Return strict JSON array.`;

    const aiUnits = await this.callGeminiJson(prompt);
    const aiDrafts = await this.persistAiUnits(aiUnits, userId, false);
    return [...matched, ...aiDrafts];
  }

  public async analyzePhotoMeal(
    base64Jpeg: string,
    mimeType: string,
    caption: string,
    userId: string,
  ): Promise<ResolvedMealItemDraft[]> {
    const prompt = `Identify every distinct food item in this meal photo${
      caption.trim() ? ` (note: "${caption.trim()}")` : ''
    }. Return PER-ONE-UNIT nutrition and estimated qty in strict JSON array.`;

    const aiUnits = await this.callGeminiJson(prompt, { base64Jpeg, mimeType });
    // For photos, items already in the local DB use DB nutrition instead of Gemini's!
    return this.persistAiUnits(aiUnits, userId, true);
  }

  private async persistAiUnits(
    units: GeminiEstimatedUnit[],
    userId: string,
    preferDbOverride: boolean,
  ): Promise<ResolvedMealItemDraft[]> {
    const deviceId = await getOrCreateDeviceId();
    const out: ResolvedMealItemDraft[] = [];

    for (const u of units) {
      if (
        !isPlausibleFoodNutrition({
          kcal: u.kcalPerUnit,
          proteinG: u.proteinPerUnit,
          carbsG: u.carbsPerUnit,
          fatG: u.fatPerUnit,
        })
      ) {
        throw new AppError({
          code: ErrorCode.AI_IMPLAUSIBLE_NUTRITION,
          message: `Nutrition values for "${u.name}" failed macro plausibility validation.`,
          retryable: true,
        });
      }

      if (preferDbOverride) {
        const dbMatch = await resolveLocalFoodMatch(undefined, userId, u.name);
        if (dbMatch && !dbMatch.needsConfirmation) {
          out.push({
            foodId: dbMatch.food.id,
            itemName: dbMatch.food.name,
            qty: Math.max(0.1, u.qty || 1),
            unit: dbMatch.food.unit,
            gramsPerUnit: dbMatch.food.gramsPerUnit,
            kcalPerUnit: dbMatch.food.kcal,
            proteinPerUnit: dbMatch.food.proteinG,
            carbsPerUnit: dbMatch.food.carbsG,
            fatPerUnit: dbMatch.food.fatG,
            resolutionSource: dbMatch.resolutionSource,
            similarity: dbMatch.similarity,
            needsConfirmation: false,
            aiFilled: false,
          });
          continue;
        }
      }

      const saved = await saveFood(undefined, {
        ownerUserId: userId,
        name: u.name.trim(),
        unit: u.unit.trim() || 'serving',
        gramsPerUnit: Math.max(1, u.gramsPerUnit || 100),
        kcal: Math.round(u.kcalPerUnit),
        proteinG: Math.round(u.proteinPerUnit * 10) / 10,
        carbsG: Math.round(u.carbsPerUnit * 10) / 10,
        fatG: Math.round(u.fatPerUnit * 10) / 10,
        source: 'ai',
        confidence: Math.max(0, Math.min(1, u.confidence || 0.75)),
        verified: false,
        deviceId,
      });

      out.push({
        foodId: saved.id,
        itemName: saved.name,
        qty: Math.max(0.1, u.qty || 1),
        unit: saved.unit,
        gramsPerUnit: saved.gramsPerUnit,
        kcalPerUnit: saved.kcal,
        proteinPerUnit: saved.proteinG,
        carbsPerUnit: saved.carbsG,
        fatPerUnit: saved.fatG,
        resolutionSource: 'ai',
        similarity: 1,
        needsConfirmation: false,
        aiFilled: true,
      });
    }

    return out;
  }

  private async callGeminiJson(
    prompt: string,
    image?: { base64Jpeg: string; mimeType: string },
  ): Promise<GeminiEstimatedUnit[]> {
    const apiKey = (await getSecret('gemini_api_key'))?.trim();
    if (!apiKey) {
      throw new AppError({
        code: ErrorCode.AI_MISSING_KEY,
        message: 'Gemini API key is not configured in Settings -> Smart Log.',
      });
    }

    const preferredModel = (await getSecret('gemini_model'))?.trim() || DEFAULT_MODEL;
    const candidateModels = [
      preferredModel,
      ...MODEL_FALLBACK_ORDER.filter((m) => m !== preferredModel),
    ];
    const parts: Array<Record<string, unknown>> = [{ text: prompt }];
    if (image) {
      parts.push({
        inline_data: { mime_type: image.mimeType, data: image.base64Jpeg },
      });
    }

    let res: Response | null = null;
    for (const model of candidateModels) {
      try {
        res = await this.fetchFn(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig: {
                temperature: 0,
                responseMimeType: 'application/json',
                responseSchema: GEMINI_RESPONSE_SCHEMA,
              },
            }),
          },
        );
      } catch (cause) {
        throw new AppError({
          code: ErrorCode.OFFLINE,
          message: 'Cannot reach Gemini while offline.',
          retryable: true,
          cause,
        });
      }

      if (res.status !== 404) {
        break;
      }
    }

    if (!res) {
      throw new AppError({
        code: ErrorCode.AI_FAILED,
        message: 'Gemini analysis failed.',
        retryable: true,
      });
    }

    if (res.status === 429) {
      throw new AppError({
        code: ErrorCode.AI_RATE_LIMITED,
        message: 'Gemini free-tier rate limit reached. Try again in a moment.',
        httpStatus: 429,
        retryable: true,
      });
    }
    if (!res.ok) {
      throw new AppError({
        code: ErrorCode.AI_FAILED,
        message: `Gemini analysis failed (${res.status}).`,
        httpStatus: res.status,
        retryable: res.status >= 500,
      });
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new AppError({
        code: ErrorCode.AI_FAILED,
        message: 'Gemini returned an empty estimate.',
        retryable: true,
      });
    }

    try {
      const parsed = JSON.parse(rawText) as GeminiEstimatedUnit[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('Empty items');
      }
      return parsed;
    } catch (cause) {
      throw new AppError({
        code: ErrorCode.AI_FAILED,
        message: 'Gemini response could not be parsed.',
        retryable: true,
        cause,
      });
    }
  }
}

/**
 * Shared singleton NutritionEngine instance used across the mobile app.
 */
export const defaultNutritionEngine: NutritionEngine = new GeminiNutritionEngine();
