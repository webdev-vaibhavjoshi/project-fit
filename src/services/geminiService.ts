import type { MealCategory, MealEntry } from '../types/nutrition';

export interface MealNutritionEstimate {
  meal: string;
  category: MealCategory;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  source: 'gemini' | 'saved';
}

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

const VALID_CATEGORIES: MealCategory[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

function normalizeCategory(raw: unknown): MealCategory {
  if (typeof raw === 'string') {
    const found = VALID_CATEGORIES.find((c) => c.toLowerCase() === raw.trim().toLowerCase());
    if (found) return found;
  }
  return 'Lunch';
}

export function findOfflineMealMatch(
  query: string,
  history: MealEntry[],
): MealNutritionEstimate | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const match = history.find((m) => m.meal.toLowerCase() === q)
    ?? history.find((m) => m.meal.toLowerCase().includes(q));
  if (!match) return null;
  return {
    meal: match.meal,
    category: match.category,
    calories: match.calories,
    protein: match.protein,
    carbs: match.carbs,
    fat: match.fat,
    source: 'saved',
  };
}

export async function estimateMealWithGemini(
  mealText: string,
  apiKey: string,
  model = 'gemini-3.5-flash-lite',
): Promise<MealNutritionEstimate> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Add your free Google AI Studio API key in Goals & AI first.');
  }

  const prompt = [
    'You are a nutritionist specializing in Indian and international home-cooked and restaurant meals.',
    `Estimate total nutrition for this meal entry: "${mealText.trim()}".`,
    'Return realistic rounded integers for total calories (kcal), protein (g), carbs (g), fat (g),',
    'and classify category as one of Breakfast, Lunch, Dinner, or Snack.',
  ].join(' ');

  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cleanKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            meal: { type: 'STRING' },
            category: { type: 'STRING', enum: VALID_CATEGORIES },
            calories: { type: 'NUMBER' },
            protein: { type: 'NUMBER' },
            carbs: { type: 'NUMBER' },
            fat: { type: 'NUMBER' },
          },
          required: ['meal', 'category', 'calories', 'protein', 'carbs', 'fat'],
        },
      },
    }),
  });

  if (!res.ok) {
    if (res.status === 429) {
      throw new Error('Gemini free-tier rate limit reached. Wait a minute or pick a saved meal.');
    }
    if (res.status === 400 || res.status === 403) {
      throw new Error('Invalid or restricted Gemini API key/model. Check Goals & AI settings.');
    }
    throw new Error(`Gemini request failed (${res.status}).`);
  }

  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response. Try rephrasing the meal.');
  }

  const parsed = JSON.parse(rawText);
  return {
    meal: mealText.trim(),
    category: normalizeCategory(parsed.category),
    calories: Math.max(0, Math.round(Number(parsed.calories) || 0)),
    protein: Math.max(0, Math.round(Number(parsed.protein) || 0)),
    carbs: Math.max(0, Math.round(Number(parsed.carbs) || 0)),
    fat: Math.max(0, Math.round(Number(parsed.fat) || 0)),
    source: 'gemini',
  };
}

export async function testGeminiConnection(
  apiKey: string,
  model = 'gemini-3.5-flash-lite',
): Promise<string> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Please paste your Google AI Studio API key first.');
  }
  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cleanKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
      generationConfig: { maxOutputTokens: 8 },
    }),
  });
  if (!res.ok) {
    throw new Error(`Connection failed (${res.status}). Verify key & free-tier model.`);
  }
  return `Connected to ${model}`;
}
