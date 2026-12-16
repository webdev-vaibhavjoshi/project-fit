import { useEffect, useMemo, useState } from 'react';
import { Drawer } from '@mui/material';
import type {
  AddModalTab,
  DailyCheckin,
  MealCategory,
  MealEntry,
  NutritionTargets,
  ToastVariant,
} from '../types/nutrition';
import { estimateMealWithGemini, findOfflineMealMatch } from '../services/geminiService';
import { todayIsoDate } from '../utils/targets';

export interface UnifiedAddPayload {
  initialTab?: AddModalTab;
  mealPrefill?: Partial<MealEntry> | null;
  date?: string;
}

interface UnifiedAddModalProps {
  open: boolean;
  payload: UnifiedAddPayload | null;
  onClose: () => void;
  onSaveMeal: (meal: MealEntry) => Promise<void>;
  onSaveCheckinPatch: (
    date: string,
    patch: Partial<Pick<DailyCheckin, 'weightKg' | 'dailySteps' | 'waterL' | 'notes'>>,
  ) => Promise<void>;
  checkins: DailyCheckin[];
  targets: NutritionTargets;
  apiKey: string;
  model: string;
  history: MealEntry[];
  onNotify: (msg: string, variant?: ToastVariant) => void;
}

type AiFieldKey = 'category' | 'calories' | 'protein' | 'carbs' | 'fat';

const MODAL_TABS: Array<{ id: AddModalTab; label: string }> = [
  { id: 'meal', label: 'Meal' },
  { id: 'water', label: 'Water' },
  { id: 'steps', label: 'Steps' },
  { id: 'weight', label: 'Weight' },
];

export function UnifiedAddModal({
  open,
  payload,
  onClose,
  onSaveMeal,
  onSaveCheckinPatch,
  checkins,
  targets,
  apiKey,
  model,
  history,
  onNotify,
}: UnifiedAddModalProps) {
  const [tab, setTab] = useState<AddModalTab>('meal');
  const [date, setDate] = useState(todayIsoDate());

  // Meal fields
  const [mealId, setMealId] = useState<string | undefined>(undefined);
  const [mealCreatedAt, setMealCreatedAt] = useState<number | undefined>(undefined);
  const [mealText, setMealText] = useState('');
  const [category, setCategory] = useState<MealCategory>('Lunch');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [estimating, setEstimating] = useState(false);

  // Notification Spec Parts A & B
  const [showAiBanner, setShowAiBanner] = useState(false);
  const [aiFields, setAiFields] = useState<Record<AiFieldKey, boolean>>({
    category: false,
    calories: false,
    protein: false,
    carbs: false,
    fat: false,
  });

  // Water / Steps / Weight fields
  const [waterStr, setWaterStr] = useState('');
  const [stepsStr, setStepsStr] = useState('');
  const [weightStr, setWeightStr] = useState('');
  const [notes, setNotes] = useState('');

  const savedQuickPicks = useMemo(() => {
    const seen = new Set<string>();
    const out: MealEntry[] = [];
    for (const m of history) {
      const k = m.meal.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        out.push(m);
      }
      if (out.length >= 6) break;
    }
    return out;
  }, [history]);

  useEffect(() => {
    if (!open) return;
    const nextTab = payload?.initialTab ?? 'meal';
    const nextDate = payload?.mealPrefill?.date ?? payload?.date ?? checkins[0]?.date ?? todayIsoDate();
    setTab(nextTab);
    setDate(nextDate);

    setMealId(payload?.mealPrefill?.id);
    setMealCreatedAt(payload?.mealPrefill?.createdAt);
    setMealText(payload?.mealPrefill?.meal ?? '');
    setCategory(payload?.mealPrefill?.category ?? 'Lunch');
    setCalories(payload?.mealPrefill?.calories != null ? String(payload.mealPrefill.calories) : '');
    setProtein(payload?.mealPrefill?.protein != null ? String(payload.mealPrefill.protein) : '');
    setCarbs(payload?.mealPrefill?.carbs != null ? String(payload.mealPrefill.carbs) : '');
    setFat(payload?.mealPrefill?.fat != null ? String(payload.mealPrefill.fat) : '');

    setShowAiBanner(false);
    setAiFields({ category: false, calories: false, protein: false, carbs: false, fat: false });

    const existing = checkins.find((c) => c.date === nextDate);
    setWaterStr(existing?.waterL != null ? String(existing.waterL) : '0');
    setStepsStr(existing?.dailySteps != null ? String(existing.dailySteps) : '');
    setWeightStr(existing?.weightKg != null ? String(existing.weightKg) : '');
    setNotes(existing?.notes ?? '');
  }, [open, payload, checkins]);

  function clearFieldAi(key: AiFieldKey) {
    setShowAiBanner(false);
    setAiFields((prev) => (prev[key] ? { ...prev, [key]: false } : prev));
  }

  function handleDateChange(nextDate: string) {
    setDate(nextDate);
    const existing = checkins.find((c) => c.date === nextDate);
    if (tab !== 'meal') {
      setWaterStr(existing?.waterL != null ? String(existing.waterL) : '0');
      setStepsStr(existing?.dailySteps != null ? String(existing.dailySteps) : '');
      setWeightStr(existing?.weightKg != null ? String(existing.weightKg) : '');
      setNotes(existing?.notes ?? '');
    }
  }

  function applyEstimate(est: {
    category: MealCategory;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  }) {
    setCategory(est.category);
    setCalories(String(est.calories));
    setProtein(String(est.protein));
    setCarbs(String(est.carbs));
    setFat(String(est.fat));
  }

  async function handleEstimateMeal() {
    const query = mealText.trim();
    if (!query) {
      onNotify('Enter a meal description first', 'warning');
      return;
    }

    if (!apiKey.trim()) {
      const offline = findOfflineMealMatch(query, history);
      if (offline) {
        applyEstimate(offline);
        onNotify("You're offline — using saved meals", 'warning');
        return;
      }
      onNotify('Add your free Gemini API key in Settings', 'info');
      return;
    }

    setEstimating(true);
    try {
      const est = await estimateMealWithGemini(query, apiKey, model);
      applyEstimate(est);
      setShowAiBanner(true);
      setAiFields({ category: true, calories: true, protein: true, carbs: true, fat: true });
    } catch {
      const offline = findOfflineMealMatch(query, history);
      if (offline) {
        applyEstimate(offline);
        onNotify("You're offline — using saved meals", 'warning');
      } else {
        onNotify("Gemini couldn't estimate — try again", 'error');
      }
    } finally {
      setEstimating(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const targetDate = date || todayIsoDate();

    if (tab === 'meal') {
      const cleanMeal = mealText.trim();
      if (!cleanMeal) {
        onNotify('Enter a meal description first', 'warning');
        return;
      }
      setShowAiBanner(false);
      await onSaveMeal({
        id: mealId ?? `meal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: targetDate,
        category,
        meal: cleanMeal,
        calories: Math.max(0, Math.round(Number(calories) || 0)),
        protein: Math.max(0, Math.round(Number(protein) || 0)),
        carbs: Math.max(0, Math.round(Number(carbs) || 0)),
        fat: Math.max(0, Math.round(Number(fat) || 0)),
        createdAt: mealCreatedAt ?? Date.now(),
      });
      onClose();
      return;
    }

    if (tab === 'water') {
      const val = Math.max(0, Number(waterStr) || 0);
      await onSaveCheckinPatch(targetDate, { waterL: Number(val.toFixed(2)) });
      onClose();
      return;
    }

    if (tab === 'steps') {
      const val = Math.max(0, Math.round(Number(stepsStr) || 0));
      await onSaveCheckinPatch(targetDate, {
        dailySteps: val,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      onClose();
      return;
    }

    if (tab === 'weight') {
      const val = Number(weightStr);
      if (!val || Number.isNaN(val) || val < 20) {
        onNotify('Enter a valid weight in kg', 'warning');
        return;
      }
      await onSaveCheckinPatch(targetDate, {
        weightKg: Number(val.toFixed(2)),
        notes: notes.trim(),
      });
      onClose();
    }
  }

  return (
    <Drawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      PaperProps={{ className: 'glass-drawer-paper' }}
    >
      <div className="sheet-handle" />
      <div className="card-head-row" style={{ marginBottom: 12 }}>
        <h2 className="card-heading">{mealId && tab === 'meal' ? 'Edit meal' : 'Log entry'}</h2>
        <button
          type="button"
          className="ghost-icon-btn interactive-press"
          aria-label="Close log entry dialog"
          onClick={onClose}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      {/* Unified Mode Switcher */}
      <div className="modal-tabs" role="tablist" aria-label="Entry type">
        {MODAL_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`modal-tab-btn interactive-press ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        {tab === 'meal' && (
          <>
            <label className="field-label" htmlFor="uniMealInput">
              Meal description
            </label>
            <div className="input-row" style={{ marginBottom: 10 }}>
              <input
                id="uniMealInput"
                type="text"
                className="glass-input"
                value={mealText}
                onChange={(e) => setMealText(e.target.value)}
                placeholder="e.g. 1 bowl dal tadka + 2 phulka"
              />
              <button
                type="button"
                className="btn-accent interactive-press"
                disabled={estimating}
                onClick={handleEstimateMeal}
              >
                {estimating ? '...' : 'Estimate'}
              </button>
            </div>

            {/* Notification Spec Part A: Inline Result Banner */}
            {showAiBanner && (
              <div className="ai-result-banner" role="status" aria-live="polite">
                <div className="ai-result-banner-left">
                  <svg className="ai-result-banner-icon" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z" />
                  </svg>
                  <span>
                    <strong>Estimated by Gemini</strong> &middot; review the values, then tap Add
                  </span>
                </div>
                <button
                  type="button"
                  className="ai-banner-close"
                  aria-label="Dismiss Gemini estimate notice"
                  onClick={() => setShowAiBanner(false)}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
            )}

            {/* Offline saved-meal quick-pick strip */}
            {savedQuickPicks.length > 0 && !mealId && (
              <div className="scroll-strip" style={{ marginBottom: 10 }}>
                {savedQuickPicks.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="quick-pick-btn interactive-press"
                    onClick={() => {
                      setMealText(m.meal);
                      applyEstimate(m);
                      setShowAiBanner(false);
                      setAiFields({ category: false, calories: false, protein: false, carbs: false, fat: false });
                      onNotify("You're offline — using saved meals", 'info');
                    }}
                  >
                    <span>{m.meal}</span>
                    <span className="chip chip-neutral">{m.calories}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="grid-2" style={{ marginBottom: 10 }}>
              <div>
                <label className="field-label" htmlFor="uniMealCat">
                  Category
                </label>
                <div className="ai-field-wrap">
                  <select
                    id="uniMealCat"
                    className={`glass-select ${aiFields.category ? 'has-ai' : ''}`}
                    value={category}
                    onChange={(e) => {
                      clearFieldAi('category');
                      setCategory(e.target.value as MealCategory);
                    }}
                  >
                    <option value="Breakfast">Breakfast</option>
                    <option value="Lunch">Lunch</option>
                    <option value="Dinner">Dinner</option>
                    <option value="Snack">Snack</option>
                  </select>
                  {aiFields.category && <span className="ai-chip-badge">AI</span>}
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="uniMealDate">
                  Date
                </label>
                <input
                  id="uniMealDate"
                  type="date"
                  className="glass-input"
                  value={date}
                  onChange={(e) => handleDateChange(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-2" style={{ marginBottom: 14 }}>
              <div>
                <label className="field-label" htmlFor="uniKcal">
                  Calories (kcal)
                </label>
                <div className="ai-field-wrap">
                  <input
                    id="uniKcal"
                    type="number"
                    min="0"
                    className={`glass-input ${aiFields.calories ? 'has-ai' : ''}`}
                    value={calories}
                    onChange={(e) => {
                      clearFieldAi('calories');
                      setCalories(e.target.value);
                    }}
                  />
                  {aiFields.calories && <span className="ai-chip-badge">AI</span>}
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="uniP">
                  Protein (g)
                </label>
                <div className="ai-field-wrap">
                  <input
                    id="uniP"
                    type="number"
                    min="0"
                    className={`glass-input ${aiFields.protein ? 'has-ai' : ''}`}
                    value={protein}
                    onChange={(e) => {
                      clearFieldAi('protein');
                      setProtein(e.target.value);
                    }}
                  />
                  {aiFields.protein && <span className="ai-chip-badge">AI</span>}
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="uniC">
                  Carbs (g)
                </label>
                <div className="ai-field-wrap">
                  <input
                    id="uniC"
                    type="number"
                    min="0"
                    className={`glass-input ${aiFields.carbs ? 'has-ai' : ''}`}
                    value={carbs}
                    onChange={(e) => {
                      clearFieldAi('carbs');
                      setCarbs(e.target.value);
                    }}
                  />
                  {aiFields.carbs && <span className="ai-chip-badge">AI</span>}
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="uniF">
                  Fat (g)
                </label>
                <div className="ai-field-wrap">
                  <input
                    id="uniF"
                    type="number"
                    min="0"
                    className={`glass-input ${aiFields.fat ? 'has-ai' : ''}`}
                    value={fat}
                    onChange={(e) => {
                      clearFieldAi('fat');
                      setFat(e.target.value);
                    }}
                  />
                  {aiFields.fat && <span className="ai-chip-badge">AI</span>}
                </div>
              </div>
            </div>
          </>
        )}

        {tab === 'water' && (
          <>
            <div className="muted-note" style={{ marginBottom: 10 }}>
              Daily goal: {targets.waterGoalL} L (35 mL/kg)
            </div>
            <div className="preset-row">
              {[0.25, 0.5, 1.0].map((inc) => (
                <button
                  key={inc}
                  type="button"
                  className="preset-chip interactive-press"
                  onClick={() =>
                    setWaterStr((prev) => ((Number(prev) || 0) + inc).toFixed(2))
                  }
                >
                  +{inc} L
                </button>
              ))}
            </div>
            <div className="grid-2" style={{ marginBottom: 14 }}>
              <div>
                <label className="field-label" htmlFor="uniWater">
                  Total water (L)
                </label>
                <input
                  id="uniWater"
                  type="number"
                  step="0.05"
                  min="0"
                  className="glass-input"
                  value={waterStr}
                  onChange={(e) => setWaterStr(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="uniWaterDate">
                  Date
                </label>
                <input
                  id="uniWaterDate"
                  type="date"
                  className="glass-input"
                  value={date}
                  onChange={(e) => handleDateChange(e.target.value)}
                />
              </div>
            </div>
          </>
        )}

        {tab === 'steps' && (
          <>
            <div className="muted-note" style={{ marginBottom: 10 }}>
              Daily goal: {targets.targetSteps.toLocaleString()} steps
            </div>
            <div className="preset-row">
              {[1000, 2500, 5000].map((inc) => (
                <button
                  key={inc}
                  type="button"
                  className="preset-chip interactive-press"
                  onClick={() =>
                    setStepsStr((prev) => String((Number(prev) || 0) + inc))
                  }
                >
                  +{inc.toLocaleString()}
                </button>
              ))}
            </div>
            <div className="grid-2" style={{ marginBottom: 10 }}>
              <div>
                <label className="field-label" htmlFor="uniSteps">
                  Daily steps
                </label>
                <input
                  id="uniSteps"
                  type="number"
                  step="50"
                  min="0"
                  className="glass-input"
                  placeholder="e.g. 8500"
                  value={stepsStr}
                  onChange={(e) => setStepsStr(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="uniStepsDate">
                  Date
                </label>
                <input
                  id="uniStepsDate"
                  type="date"
                  className="glass-input"
                  value={date}
                  onChange={(e) => handleDateChange(e.target.value)}
                />
              </div>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label className="field-label" htmlFor="uniStepsNotes">
                Notes (optional)
              </label>
              <input
                id="uniStepsNotes"
                type="text"
                className="glass-input"
                placeholder="Morning walk, evening run..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </>
        )}

        {tab === 'weight' && (
          <>
            <div className="muted-note" style={{ marginBottom: 10 }}>
              Goal: {targets.targetWeightKg.toFixed(1)} kg &middot; All targets update automatically
            </div>
            <div className="grid-2" style={{ marginBottom: 10 }}>
              <div>
                <label className="field-label" htmlFor="uniWeight">
                  Weight (kg)
                </label>
                <input
                  id="uniWeight"
                  type="number"
                  step="0.05"
                  min="25"
                  className="glass-input"
                  placeholder="e.g. 103.80"
                  value={weightStr}
                  onChange={(e) => setWeightStr(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="uniWeightDate">
                  Date
                </label>
                <input
                  id="uniWeightDate"
                  type="date"
                  className="glass-input"
                  value={date}
                  onChange={(e) => handleDateChange(e.target.value)}
                />
              </div>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label className="field-label" htmlFor="uniWeightNotes">
                Notes (optional)
              </label>
              <input
                id="uniWeightNotes"
                type="text"
                className="glass-input"
                placeholder="Morning weigh-in, sleep..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </>
        )}

        <button type="submit" className="btn-primary interactive-press" style={{ width: '100%' }}>
          {tab === 'meal'
            ? mealId
              ? 'Save meal'
              : 'Add to Meal log'
            : tab === 'water'
              ? 'Save water'
              : tab === 'steps'
                ? 'Save steps'
                : 'Save weight'}
        </button>
      </form>
    </Drawer>
  );
}
