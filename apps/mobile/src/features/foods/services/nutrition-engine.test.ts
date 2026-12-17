// @vitest-environment node
/**
 * @file Unit tests verifying Smart Food Resolver: local DB priority over AI, Gemini persistence, and Atwater sanity check.
 */
import { LOCAL_ANON_USER_ID, uuidv7 } from '@nutritrack/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runMigrations, seedGlobalFoods, setDatabaseForTesting } from '../../../db';
import { InMemoryNodeSqliteExecutor } from '../../../db/test-executor';
import * as keystore from '../../../lib/keystore';
import { GeminiNutritionEngine, parseMealSegments } from './nutrition-engine';

describe('Smart Food Resolver (NutritionEngine)', () => {
  let db: InMemoryNodeSqliteExecutor | null = null;
  const deviceId = uuidv7();

  afterEach(async () => {
    vi.restoreAllMocks();
    setDatabaseForTesting(null);
    await db?.close();
    db = null;
  });

  it('parses natural-language meal quantities cleanly', () => {
    expect(parseMealSegments('2 boiled eggs + 3 roti and 1 cup curd')).toEqual([
      { rawText: '2 boiled eggs', query: 'boiled eggs', qty: 2 },
      { rawText: '3 roti', query: 'roti', qty: 3 },
      { rawText: '1 cup curd', query: 'cup curd', qty: 1 },
    ]);
  });

  it('resolves known foods offline without calling Gemini, and persists new AI foods as source=ai', async () => {
    db = new InMemoryNodeSqliteExecutor();
    setDatabaseForTesting(db);
    await runMigrations(db);
    await seedGlobalFoods(db, deviceId);

    const fetchSpy = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify([
                      {
                        name: 'Avocado Toast',
                        qty: 1,
                        unit: 'slice',
                        gramsPerUnit: 120,
                        kcalPerUnit: 240,
                        proteinPerUnit: 6,
                        carbsPerUnit: 22,
                        fatPerUnit: 14,
                        confidence: 0.9,
                      },
                    ]),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      );
    });

    vi.spyOn(keystore, 'getSecret').mockImplementation(async (k) =>
      k === 'gemini_api_key' ? 'AIzaMockKeyForUnitTest' : k === 'device_id' ? deviceId : null,
    );

    const engine = new GeminiNutritionEngine(fetchSpy);

    // 1. Pure offline meal -> ZERO fetch calls
    const offlineOnly = await engine.resolveTextMeal('2 roti + 2 boiled eggs', LOCAL_ANON_USER_ID);
    expect(offlineOnly).toHaveLength(2);
    expect(fetchSpy).toHaveBeenCalledTimes(0);

    // 2. Mixed meal: 1 local + 1 unknown -> local returned immediately, Gemini called once for unknown
    const localProgress = vi.fn();
    const mixed = await engine.resolveTextMeal(
      '2 roti, 1 Avocado Toast',
      LOCAL_ANON_USER_ID,
      localProgress,
    );
    expect(localProgress).toHaveBeenCalledTimes(1);
    expect(mixed).toHaveLength(2);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // 3. Re-querying "Avocado Toast" now hits local DB (source='ai') with ZERO Gemini calls!
    const cached = await engine.resolveTextMeal('2 Avocado Toast', LOCAL_ANON_USER_ID);
    expect(cached[0]?.foodId).toBeTruthy();
    expect(cached[0]?.qty).toBe(2);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('prefers local stored nutrition for photo items already in the database', async () => {
    db = new InMemoryNodeSqliteExecutor();
    setDatabaseForTesting(db);
    await runMigrations(db);
    await seedGlobalFoods(db, deviceId);

    const fetchSpy = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify([
                      {
                        name: 'roti',
                        qty: 3,
                        unit: 'piece',
                        gramsPerUnit: 50,
                        kcalPerUnit: 199, // Inaccurate Gemini guess vs DB 104 kcal!
                        proteinPerUnit: 5,
                        carbsPerUnit: 35,
                        fatPerUnit: 4,
                        confidence: 0.85,
                      },
                    ]),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      );
    });

    vi.spyOn(keystore, 'getSecret').mockImplementation(async (k) =>
      k === 'gemini_api_key' ? 'AIzaMockKeyForUnitTest' : k === 'device_id' ? deviceId : null,
    );

    const engine = new GeminiNutritionEngine(fetchSpy);
    const items = await engine.analyzePhotoMeal('AAAA', 'image/jpeg', '', LOCAL_ANON_USER_ID);
    expect(items[0]?.kcalPerUnit).toBe(104);
    expect(items[0]?.qty).toBe(3);
    expect(items[0]?.resolutionSource).toBe('alias');
  });

  it('automatically falls back to supported Gemini model on 404 model response', async () => {
    db = new InMemoryNodeSqliteExecutor();
    setDatabaseForTesting(db);
    await runMigrations(db);

    const fetchSpy = vi.fn<typeof fetch>(async (url) => {
      if (String(url).includes('gemini-2.5-flash-lite')) {
        return new Response(JSON.stringify({ error: { code: 404 } }), { status: 404 });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify([
                      {
                        name: 'Boiled Egg',
                        qty: 2,
                        unit: 'egg',
                        gramsPerUnit: 50,
                        kcalPerUnit: 78,
                        proteinPerUnit: 6.3,
                        carbsPerUnit: 0.6,
                        fatPerUnit: 5.3,
                        confidence: 0.95,
                      },
                    ]),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      );
    });

    vi.spyOn(keystore, 'getSecret').mockImplementation(async (k) => {
      if (k === 'gemini_api_key') return 'AIzaMockKeyForUnitTest';
      if (k === 'gemini_model') return 'gemini-2.5-flash-lite';
      if (k === 'device_id') return deviceId;
      return null;
    });

    const engine = new GeminiNutritionEngine(fetchSpy);
    const items = await engine.resolveTextMeal('2 boilded eggs', LOCAL_ANON_USER_ID);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(items[0]?.itemName).toBe('Boiled Egg');
    expect(items[0]?.kcalPerUnit).toBe(78);
  });
});
