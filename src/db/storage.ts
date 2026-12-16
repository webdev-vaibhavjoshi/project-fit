import type {
  AppBackup,
  DailyCheckin,
  GeminiSettings,
  MealEntry,
  SummaryCardConfig,
  UserProfile,
} from '../types/nutrition';

const DB_NAME = 'nutritrack_ai_db';
const DB_VERSION = 1;
const STORE_MEALS = 'meals';
const STORE_CHECKINS = 'checkins';
const STORE_META = 'meta';

const SEED_DATE = '2026-12-15';

export const DEFAULT_SUMMARY_LAYOUT: SummaryCardConfig[] = [
  { id: 'nutrition', label: "Today's nutrition", visible: true, collapsed: false, size: 'normal' },
  { id: 'water', label: 'Hydration (Water)', visible: true, collapsed: false, size: 'normal' },
  { id: 'weight', label: 'Weight trend', visible: true, collapsed: false, size: 'normal' },
  { id: 'steps_days', label: 'Steps & Days', visible: true, collapsed: false, size: 'normal' },
  { id: 'averages', label: 'Period average', visible: true, collapsed: false, size: 'normal' },
  { id: 'calories_chart', label: 'Calories chart', visible: true, collapsed: false, size: 'normal' },
  { id: 'rollup', label: 'Daily rollup', visible: true, collapsed: false, size: 'normal' },
];

export const DEFAULT_PROFILE: UserProfile = {
  targetWeightKg: 90.0,
  theme: 'light',
  onboardingDone: false,
  summaryLayout: DEFAULT_SUMMARY_LAYOUT,
};

export const DEFAULT_GEMINI_SETTINGS: GeminiSettings = {
  apiKey: '',
  model: 'gemini-3.5-flash-lite',
};

const SEED_MEALS: MealEntry[] = [
  {
    id: 'seed-1',
    date: SEED_DATE,
    category: 'Breakfast',
    meal: '1 cup Gujarati ginger tea (with sugar)',
    calories: 95,
    protein: 2,
    carbs: 14,
    fat: 3,
    createdAt: 1797321600001,
  },
  {
    id: 'seed-2',
    date: SEED_DATE,
    category: 'Breakfast',
    meal: '2 bhakhri',
    calories: 340,
    protein: 8,
    carbs: 50,
    fat: 12,
    createdAt: 1797321600002,
  },
  {
    id: 'seed-3',
    date: SEED_DATE,
    category: 'Breakfast',
    meal: '2 medium besan chilla',
    calories: 300,
    protein: 14,
    carbs: 36,
    fat: 11,
    createdAt: 1797321600003,
  },
  {
    id: 'seed-4',
    date: SEED_DATE,
    category: 'Lunch',
    meal: '1 tiffin bowl dum aloo sabji',
    calories: 320,
    protein: 5,
    carbs: 34,
    fat: 18,
    createdAt: 1797321600004,
  },
  {
    id: 'seed-5',
    date: SEED_DATE,
    category: 'Lunch',
    meal: '3 bhakhri',
    calories: 510,
    protein: 12,
    carbs: 75,
    fat: 18,
    createdAt: 1797321600005,
  },
];

const SEED_CHECKINS: DailyCheckin[] = [
  {
    date: SEED_DATE,
    weightKg: 104.25,
    dailySteps: 7000,
    waterL: 2.5,
    notes: 'Starting weight',
    updatedAt: 1797321600000,
  },
];

function mergeSummaryLayout(saved?: SummaryCardConfig[]): SummaryCardConfig[] {
  if (!Array.isArray(saved) || saved.length === 0) return DEFAULT_SUMMARY_LAYOUT;
  const map = new Map(saved.map((c) => [c.id, c]));
  const merged = saved.filter((c) => DEFAULT_SUMMARY_LAYOUT.some((d) => d.id === c.id));
  for (const def of DEFAULT_SUMMARY_LAYOUT) {
    if (!map.has(def.id)) merged.push(def);
  }
  return merged;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_MEALS)) {
        const mealStore = db.createObjectStore(STORE_MEALS, { keyPath: 'id' });
        mealStore.createIndex('date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_CHECKINS)) {
        db.createObjectStore(STORE_CHECKINS, { keyPath: 'date' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadInitialData(): Promise<{
  meals: MealEntry[];
  checkins: DailyCheckin[];
  profile: UserProfile;
  gemini: GeminiSettings;
}> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_MEALS, STORE_CHECKINS, STORE_META], 'readwrite');
  const mealsStore = tx.objectStore(STORE_MEALS);
  const checkinsStore = tx.objectStore(STORE_CHECKINS);
  const metaStore = tx.objectStore(STORE_META);

  const seededFlag = await txPromise(metaStore.get('seeded'));
  if (!seededFlag) {
    for (const m of SEED_MEALS) mealsStore.put(m);
    for (const c of SEED_CHECKINS) checkinsStore.put(c);
    metaStore.put({ key: 'profile', value: DEFAULT_PROFILE });
    metaStore.put({ key: 'gemini', value: DEFAULT_GEMINI_SETTINGS });
    metaStore.put({ key: 'seeded', value: true });
  }

  const [meals, checkins, profRow, geminiRow] = await Promise.all([
    txPromise(mealsStore.getAll()) as Promise<MealEntry[]>,
    txPromise(checkinsStore.getAll()) as Promise<DailyCheckin[]>,
    txPromise(metaStore.get('profile')),
    txPromise(metaStore.get('gemini')),
  ]);

  db.close();

  const rawProf = (profRow?.value ?? {}) as Partial<UserProfile>;

  return {
    meals: meals.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    checkins: checkins.sort((a, b) => b.date.localeCompare(a.date)),
    profile: {
      targetWeightKg: rawProf.targetWeightKg ?? DEFAULT_PROFILE.targetWeightKg,
      theme: rawProf.theme === 'dark' ? 'dark' : 'light',
      onboardingDone: Boolean(rawProf.onboardingDone),
      summaryLayout: mergeSummaryLayout(rawProf.summaryLayout),
    },
    gemini: { ...DEFAULT_GEMINI_SETTINGS, ...(geminiRow?.value ?? {}) },
  };
}

export async function putMeal(meal: MealEntry): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_MEALS, 'readwrite');
  await txPromise(tx.objectStore(STORE_MEALS).put(meal));
  db.close();
}

export async function deleteMealById(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_MEALS, 'readwrite');
  await txPromise(tx.objectStore(STORE_MEALS).delete(id));
  db.close();
}

export async function putCheckin(checkin: DailyCheckin): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_CHECKINS, 'readwrite');
  await txPromise(tx.objectStore(STORE_CHECKINS).put(checkin));
  db.close();
}

export async function saveMeta(
  key: 'profile' | 'gemini',
  value: UserProfile | GeminiSettings,
): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readwrite');
  await txPromise(tx.objectStore(STORE_META).put({ key, value }));
  db.close();
}

export async function restoreFullBackup(backup: AppBackup): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_MEALS, STORE_CHECKINS, STORE_META], 'readwrite');
  const mealsStore = tx.objectStore(STORE_MEALS);
  const checkinsStore = tx.objectStore(STORE_CHECKINS);
  const metaStore = tx.objectStore(STORE_META);

  mealsStore.clear();
  checkinsStore.clear();

  for (const m of backup.meals) mealsStore.put(m);
  for (const c of backup.checkins) checkinsStore.put(c);
  if (backup.profile) metaStore.put({ key: 'profile', value: backup.profile });
  metaStore.put({ key: 'seeded', value: true });

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
