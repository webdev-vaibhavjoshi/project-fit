import { useCallback, useEffect, useMemo, useState } from 'react';
import { createTheme, ThemeProvider } from '@mui/material';
import type {
  AddModalTab,
  DailyCheckin,
  GeminiSettings,
  MealEntry,
  SummaryCardConfig,
  ToastMessage,
  ToastVariant,
  UserProfile,
} from './types/nutrition';
import {
  DEFAULT_GEMINI_SETTINGS,
  DEFAULT_PROFILE,
  deleteMealById,
  loadInitialData,
  putCheckin,
  putMeal,
  restoreFullBackup,
  saveMeta,
} from './db/storage';
import {
  calculateTargetsFromWeight,
  computeDailyRollups,
  computePeriodAverages,
  getLatestWeight,
  todayIsoDate,
} from './utils/targets';
import {
  exportJsonBackup,
  exportWorkbookXlsx,
  parseImportedFile,
} from './services/excelService';
import { SummaryScreen } from './screens/SummaryScreen';
import { MealLogScreen } from './screens/MealLogScreen';
import { WeightScreen } from './screens/WeightScreen';
import { StepsScreen } from './screens/StepsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { UnifiedAddModal, type UnifiedAddPayload } from './components/UnifiedAddModal';
import { TopToast } from './components/TopToast';
import { OnboardingFlow } from './components/OnboardingFlow';

type TabKey = 'summary' | 'meals' | 'weight' | 'steps' | 'settings';

const muiTheme = createTheme({
  typography: {
    fontFamily: 'var(--font-body)',
  },
  shape: {
    borderRadius: 28,
  },
});

export function App() {
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('summary');
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [checkins, setCheckins] = useState<DailyCheckin[]>([]);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [gemini, setGemini] = useState<GeminiSettings>(DEFAULT_GEMINI_SETTINGS);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addPayload, setAddPayload] = useState<UnifiedAddPayload | null>(null);
  const [toastQueue, setToastQueue] = useState<ToastMessage[]>([]);

  useEffect(() => {
    void (async () => {
      try {
        const data = await loadInitialData();
        setMeals(data.meals);
        setCheckins(data.checkins);
        setProfile(data.profile);
        setGemini(data.gemini);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', profile.theme);
  }, [profile.theme]);

  const latestWeightKg = useMemo(() => getLatestWeight(checkins, 104.25), [checkins]);

  const effectiveTargets = useMemo(
    () => calculateTargetsFromWeight(latestWeightKg, profile),
    [profile, latestWeightKg],
  );

  const rollups = useMemo(
    () => computeDailyRollups(meals, checkins, effectiveTargets),
    [meals, checkins, effectiveTargets],
  );

  const sevenDay = useMemo(() => computePeriodAverages(rollups.slice(-7)), [rollups]);

  const notify = useCallback((text: string, variant: ToastVariant = 'info') => {
    setToastQueue((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text, variant },
    ]);
  }, []);

  const dismissCurrentToast = useCallback(() => {
    setToastQueue((prev) => prev.slice(1));
  }, []);

  function openUnifiedAdd(payload: UnifiedAddPayload) {
    setAddPayload(payload);
    setAddModalOpen(true);
  }

  async function handleSaveMeal(entry: MealEntry) {
    await putMeal(entry);
    setMeals((prev) => {
      const idx = prev.findIndex((m) => m.id === entry.id);
      const next = idx >= 0 ? prev.map((m) => (m.id === entry.id ? entry : m)) : [entry, ...prev];
      return next.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
    });
    notify('Added to Meal log', 'success');
  }

  async function handleDeleteMeal(id: string) {
    await deleteMealById(id);
    setMeals((prev) => prev.filter((m) => m.id !== id));
    notify('Meal removed', 'info');
  }

  async function handleSaveCheckinPatch(
    date: string,
    patch: Partial<Pick<DailyCheckin, 'weightKg' | 'dailySteps' | 'waterL' | 'notes'>>,
  ) {
    const targetDate = date || todayIsoDate();
    const existing = checkins.find((c) => c.date === targetDate);
    const merged: DailyCheckin = {
      date: targetDate,
      weightKg: patch.weightKg !== undefined ? patch.weightKg : (existing?.weightKg ?? null),
      dailySteps: patch.dailySteps !== undefined ? patch.dailySteps : (existing?.dailySteps ?? null),
      waterL: patch.waterL !== undefined ? patch.waterL : (existing?.waterL ?? null),
      notes: patch.notes !== undefined ? patch.notes : (existing?.notes ?? ''),
      updatedAt: Date.now(),
    };
    await putCheckin(merged);
    setCheckins((prev) => {
      const idx = prev.findIndex((c) => c.date === targetDate);
      const next = idx >= 0 ? prev.map((c) => (c.date === targetDate ? merged : c)) : [merged, ...prev];
      return next.sort((a, b) => b.date.localeCompare(a.date));
    });
    if (patch.weightKg != null) {
      notify(`Saved ${patch.weightKg.toFixed(2)} kg — targets updated`, 'success');
    } else if (patch.dailySteps != null) {
      notify(`Saved ${patch.dailySteps.toLocaleString()} steps`, 'success');
    } else if (patch.waterL != null) {
      notify(`Saved ${patch.waterL.toFixed(2)} L water`, 'success');
    } else {
      notify('Entry saved', 'success');
    }
  }

  async function handleSaveProfile(next: UserProfile) {
    setProfile(next);
    await saveMeta('profile', next);
  }

  async function handleChangeLayout(nextLayout: SummaryCardConfig[]) {
    await handleSaveProfile({ ...profile, summaryLayout: nextLayout });
  }

  async function handleSaveGemini(next: GeminiSettings) {
    setGemini(next);
    await saveMeta('gemini', next);
  }

  async function handleCompleteOnboarding(opts: {
    currentWeightKg: number;
    targetWeightKg: number;
    apiKey: string;
  }) {
    const nextProf: UserProfile = {
      ...profile,
      targetWeightKg: opts.targetWeightKg,
      onboardingDone: true,
    };
    await handleSaveProfile(nextProf);
    if (opts.apiKey) {
      await handleSaveGemini({ ...gemini, apiKey: opts.apiKey });
    }
    const latestDate = checkins[0]?.date ?? todayIsoDate();
    await handleSaveCheckinPatch(latestDate, { weightKg: opts.currentWeightKg });
    notify('Welcome to NutriTrack AI', 'success');
  }

  async function handleExportExcel() {
    await exportWorkbookXlsx(rollups, meals, checkins, effectiveTargets, sevenDay);
    notify('Excel workbook exported', 'success');
  }

  async function handleBackupJson() {
    await exportJsonBackup(meals, checkins, profile);
    notify('JSON backup created', 'success');
  }

  async function handleRestoreFile(file: File) {
    try {
      const restored = await parseImportedFile(file, profile);
      await restoreFullBackup(restored);
      setMeals(restored.meals.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt));
      setCheckins(restored.checkins.sort((a, b) => b.date.localeCompare(a.date)));
      setProfile(restored.profile);
      notify(`Restored ${restored.meals.length} meals & ${restored.checkins.length} check-ins`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Restore failed', 'error');
    }
  }

  if (!ready) {
    return (
      <div className="app-shell" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div className="glass card">
          <div className="num" style={{ fontSize: 18 }}>Loading NutriTrack AI...</div>
        </div>
      </div>
    );
  }

  if (!profile.onboardingDone) {
    return (
      <ThemeProvider theme={muiTheme}>
        <TopToast toast={toastQueue[0] ?? null} onDismiss={dismissCurrentToast} />
        <OnboardingFlow
          initialWeightKg={latestWeightKg}
          initialTargetWeightKg={profile.targetWeightKg}
          initialApiKey={gemini.apiKey}
          onComplete={handleCompleteOnboarding}
        />
      </ThemeProvider>
    );
  }

  const defaultModalTabForScreen: AddModalTab =
    activeTab === 'weight' ? 'weight' : activeTab === 'steps' ? 'steps' : 'meal';

  return (
    <ThemeProvider theme={muiTheme}>
      <TopToast toast={toastQueue[0] ?? null} onDismiss={dismissCurrentToast} />

      <div className="app-shell">
        {activeTab === 'summary' && (
          <SummaryScreen
            rollups={rollups}
            targets={effectiveTargets}
            latestWeightKg={latestWeightKg}
            layout={profile.summaryLayout}
            onChangeLayout={handleChangeLayout}
            onOpenAdd={(t) => openUnifiedAdd({ initialTab: t })}
          />
        )}

        {activeTab === 'meals' && (
          <MealLogScreen
            meals={meals}
            onOpenMealModal={(prefill) =>
              openUnifiedAdd({ initialTab: 'meal', mealPrefill: prefill ?? null })
            }
            onDeleteMeal={handleDeleteMeal}
          />
        )}

        {activeTab === 'weight' && (
          <WeightScreen
            checkins={checkins}
            targets={effectiveTargets}
            latestWeightKg={latestWeightKg}
            onEditWeight={(date) => openUnifiedAdd({ initialTab: 'weight', date })}
          />
        )}

        {activeTab === 'steps' && (
          <StepsScreen
            checkins={checkins}
            targets={effectiveTargets}
            latestWeightKg={latestWeightKg}
            onEditSteps={(date) => openUnifiedAdd({ initialTab: 'steps', date })}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsScreen
            profile={profile}
            effectiveTargets={effectiveTargets}
            latestWeightKg={latestWeightKg}
            gemini={gemini}
            onSaveProfile={handleSaveProfile}
            onSaveGemini={handleSaveGemini}
            onExportExcel={handleExportExcel}
            onBackupJson={handleBackupJson}
            onRestoreFile={handleRestoreFile}
            onReplayOnboarding={() => void handleSaveProfile({ ...profile, onboardingDone: false })}
            onNotify={notify}
          />
        )}
      </div>

      {/* Fixed Floating Footer: "Add" pill across ALL screens */}
      <footer className="floating-footer">
        <button
          type="button"
          className="fab-add"
          onClick={() => openUnifiedAdd({ initialTab: defaultModalTabForScreen })}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z" />
          </svg>
          Add
        </button>

        <nav className="tab-bar" aria-label="Primary">
          {(
            [
              { id: 'summary', label: 'Summary' },
              { id: 'meals', label: 'Meals' },
              { id: 'weight', label: 'Weight' },
              { id: 'steps', label: 'Steps' },
              { id: 'settings', label: 'Settings' },
            ] as Array<{ id: TabKey; label: string }>
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`tab-btn ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setActiveTab(tab.id);
                  window.scrollTo({ top: 0, behavior: 'instant' });
                }}
              >
                {tab.id === 'summary' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
                    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
                    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
                    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
                  </svg>
                )}
                {tab.id === 'meals' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M8 6h12M8 12h12M8 18h8" />
                    <circle cx="4.5" cy="6" r="0.6" />
                    <circle cx="4.5" cy="12" r="0.6" />
                    <circle cx="4.5" cy="18" r="0.6" />
                  </svg>
                )}
                {tab.id === 'weight' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="4" y="4" width="16" height="16" rx="4" />
                    <path d="M8.5 10a4.5 3.2 0 0 1 7 0" />
                    <path d="M12 10l1.6-1.8" />
                  </svg>
                )}
                {tab.id === 'steps' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M7 18l2-5 3-2 2 3 3 4" />
                    <circle cx="12" cy="5.5" r="2" />
                    <path d="M6 12l3-2.5 3 .5 3 2.5" />
                  </svg>
                )}
                {tab.id === 'settings' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="3.2" />
                    <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z" />
                  </svg>
                )}
                {tab.label}
              </button>
            );
          })}
        </nav>
      </footer>

      <UnifiedAddModal
        open={addModalOpen}
        payload={addPayload}
        onClose={() => setAddModalOpen(false)}
        onSaveMeal={handleSaveMeal}
        onSaveCheckinPatch={handleSaveCheckinPatch}
        checkins={checkins}
        targets={effectiveTargets}
        apiKey={gemini.apiKey}
        model={gemini.model}
        history={meals}
        onNotify={notify}
      />
    </ThemeProvider>
  );
}

export default App;
