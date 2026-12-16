import { useEffect, useRef, useState } from 'react';
import { Switch } from '@mui/material';
import type {
  GeminiSettings,
  NutritionTargets,
  ThemeMode,
  ToastVariant,
  UserProfile,
} from '../types/nutrition';
import { testGeminiConnection } from '../services/geminiService';
import { DEFAULT_SUMMARY_LAYOUT } from '../db/storage';

interface SettingsScreenProps {
  profile: UserProfile;
  effectiveTargets: NutritionTargets;
  latestWeightKg: number;
  gemini: GeminiSettings;
  onSaveProfile: (p: UserProfile) => Promise<void>;
  onSaveGemini: (g: GeminiSettings) => Promise<void>;
  onExportExcel: () => Promise<void>;
  onBackupJson: () => Promise<void>;
  onRestoreFile: (file: File) => Promise<void>;
  onReplayOnboarding: () => void;
  onNotify: (msg: string, variant?: ToastVariant) => void;
}

export function SettingsScreen({
  profile,
  effectiveTargets,
  latestWeightKg,
  gemini,
  onSaveProfile,
  onSaveGemini,
  onExportExcel,
  onBackupJson,
  onRestoreFile,
  onReplayOnboarding,
  onNotify,
}: SettingsScreenProps) {
  const [apiKey, setApiKey] = useState(gemini.apiKey);
  const [model, setModel] = useState(gemini.model);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);

  const [targetWeightStr, setTargetWeightStr] = useState(String(profile.targetWeightKg));
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => setApiKey(gemini.apiKey), [gemini.apiKey]);
  useEffect(() => setModel(gemini.model), [gemini.model]);
  useEffect(() => setTargetWeightStr(String(profile.targetWeightKg)), [profile.targetWeightKg]);

  async function handleToggleTheme(isDark: boolean) {
    const nextTheme: ThemeMode = isDark ? 'dark' : 'light';
    await onSaveProfile({ ...profile, theme: nextTheme });
    onNotify(`Switched to ${nextTheme} mode`, 'info');
  }

  async function handleTestKey() {
    setTesting(true);
    try {
      await onSaveGemini({ apiKey: apiKey.trim(), model });
      const msg = await testGeminiConnection(apiKey, model);
      onNotify(msg, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Connection test failed', 'error');
    } finally {
      setTesting(false);
    }
  }

  async function handleSaveGoalWeight(e: React.FormEvent) {
    e.preventDefault();
    const val = Number(targetWeightStr);
    if (!val || Number.isNaN(val) || val < 35) {
      onNotify('Enter a valid target weight in kg', 'warning');
      return;
    }
    await onSaveProfile({ ...profile, targetWeightKg: Number(val.toFixed(1)) });
    onNotify(`Goal set to ${val.toFixed(1)} kg — targets updated`, 'success');
  }

  return (
    <div className="screen-animate">
      <header className="screen-header">
        <div>
          <h1 className="num screen-title">Settings</h1>
          <div className="screen-subtitle">Theme, goals, Gemini AI &amp; backups</div>
        </div>
        <button
          type="button"
          className="icon-circle-btn"
          aria-label="Export Excel workbook"
          onClick={onExportExcel}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3v12M7 10l5 5 5-5" />
            <path d="M5 19h14" />
          </svg>
        </button>
      </header>

      <main className="screen-main">
        {/* Appearance: Dark / Light Mode Toggle */}
        <section className="glass card card-animate" aria-label="Appearance">
          <div className="card-head-row">
            <div>
              <h2 className="card-heading">Appearance</h2>
              <div className="muted-note">
                {profile.theme === 'dark' ? 'Warm Obsidian Dark' : 'Warm Glass Light'}
              </div>
            </div>
            <Switch
              checked={profile.theme === 'dark'}
              inputProps={{ 'aria-label': 'Toggle dark mode' }}
              onChange={(_, checked) => void handleToggleTheme(checked)}
              sx={{
                '& .MuiSwitch-switchBase.Mui-checked': { color: 'var(--accent-solid)' },
                '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': {
                  backgroundColor: 'var(--accent-from)',
                },
              }}
            />
          </div>
        </section>

        {/* Weight-Only Goal + Live Auto-Calculated Targets */}
        <section className="glass card card-animate" aria-label="Target weight goal">
          <form onSubmit={handleSaveGoalWeight}>
            <div className="card-head-row" style={{ marginBottom: 10 }}>
              <div>
                <h2 className="card-heading">Your weight goal</h2>
                <div className="muted-note">Current weight: {latestWeightKg.toFixed(2)} kg</div>
              </div>
              <span className="chip chip-ok">Auto-calculated</span>
            </div>

            <label className="field-label" htmlFor="goalWeightOnly">
              Target weight (kg)
            </label>
            <div className="input-row">
              <input
                id="goalWeightOnly"
                type="number"
                step="0.5"
                min="35"
                className="glass-input"
                value={targetWeightStr}
                onChange={(e) => setTargetWeightStr(e.target.value)}
              />
              <button type="submit" className="btn-primary interactive-press">
                Save goal
              </button>
            </div>
          </form>

          <div className="card-divider-footer">
            <div style={{ fontWeight: 600, color: 'var(--ink)', marginBottom: 8 }}>
              Real-time auto targets (from {latestWeightKg.toFixed(2)} kg)
            </div>
            <div className="avg-grid" style={{ marginTop: 4 }}>
              <div className="avg-cell-top">
                <div className="avg-label">Calories</div>
                <div className="avg-num-row">
                  <span className="num avg-num" style={{ fontSize: 16 }}>
                    {effectiveTargets.kcalMin.toLocaleString()}&ndash;{effectiveTargets.kcalMax.toLocaleString()}
                  </span>
                </div>
              </div>
              <div className="avg-cell-top">
                <div className="avg-label">Protein</div>
                <div className="avg-num-row">
                  <span className="num avg-num" style={{ fontSize: 16 }}>
                    {effectiveTargets.proteinGoal}g
                  </span>
                </div>
              </div>
              <div className="avg-cell-top">
                <div className="avg-label">Carbs / Fat</div>
                <div className="avg-num-row">
                  <span className="num avg-num" style={{ fontSize: 16 }}>
                    {effectiveTargets.carbsGoal}/{effectiveTargets.fatGoal}g
                  </span>
                </div>
              </div>
              <div className="avg-cell-bot">
                <div className="avg-label">Water</div>
                <div className="avg-num-row">
                  <span className="num avg-num" style={{ fontSize: 16 }}>
                    {effectiveTargets.waterGoalL} L
                  </span>
                </div>
              </div>
              <div className="avg-cell-bot">
                <div className="avg-label">Steps</div>
                <div className="avg-num-row">
                  <span className="num avg-num" style={{ fontSize: 16 }}>
                    {effectiveTargets.targetSteps.toLocaleString()}
                  </span>
                </div>
              </div>
              <div className="avg-cell-bot">
                <div className="avg-label">Loss pace</div>
                <div className="avg-num-row">
                  <span className="num avg-num" style={{ fontSize: 16 }}>
                    {effectiveTargets.weeklyLossMinKg}&ndash;{effectiveTargets.weeklyLossMaxKg}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Gemini Free Tier Setup */}
        <section className="glass card card-animate" aria-label="Gemini API setup">
          <div className="card-head-row" style={{ marginBottom: 10 }}>
            <h2 className="card-heading">Gemini AI (Free Tier)</h2>
            <span className={`chip ${apiKey.trim() ? 'chip-ok' : 'chip-under'}`}>
              {apiKey.trim() ? 'Key saved' : 'Key needed'}
            </span>
          </div>

          <label className="field-label" htmlFor="geminiKeyField">
            Google AI Studio API key (stored locally on device)
          </label>
          <div className="input-row" style={{ marginBottom: 10 }}>
            <input
              id="geminiKeyField"
              type={showKey ? 'text' : 'password'}
              className="glass-input"
              placeholder="Paste AIza... key"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <button
              type="button"
              className="icon-circle-btn"
              aria-label="Show or hide API key"
              onClick={() => setShowKey((s) => !s)}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
                <circle cx="12" cy="12" r="2.5" />
              </svg>
            </button>
          </div>

          <div className="grid-2">
            <div>
              <label className="field-label" htmlFor="geminiModelField">
                Free-tier model
              </label>
              <select
                id="geminiModelField"
                className="glass-select"
                value={model}
                onChange={(e) => {
                  const next = e.target.value;
                  setModel(next);
                  void onSaveGemini({ apiKey: apiKey.trim(), model: next });
                }}
              >
                <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite</option>
                <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite</option>
              </select>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button
                type="button"
                className="btn-glass interactive-press"
                style={{ width: '100%' }}
                disabled={testing}
                onClick={handleTestKey}
              >
                {testing ? 'Testing...' : 'Save & Test'}
              </button>
            </div>
          </div>

          <ol className="step-list">
            <li>
              Visit <strong>aistudio.google.com</strong> &rarr; sign in with Google (no card needed).
            </li>
            <li>
              Click <strong>Get API key &rarr; Create API key</strong>.
            </li>
            <li>
              Paste above and tap <strong>Save &amp; Test</strong>.
            </li>
          </ol>
        </section>

        {/* Excel Export + Backup & Restore */}
        <section className="glass card card-animate" aria-label="Excel export and backup restore">
          <h2 className="card-heading">Export, backup &amp; restore</h2>
          <div className="muted-note" style={{ marginTop: 4, marginBottom: 12 }}>
            Unlimited days stored locally. Export matches your 3-sheet Excel template.
          </div>

          <button type="button" className="btn-accent interactive-press" style={{ width: '100%', marginBottom: 10 }} onClick={onExportExcel}>
            Export Excel (.xlsx)
          </button>

          <div className="grid-2">
            <button type="button" className="btn-glass interactive-press" onClick={onBackupJson}>
              Backup JSON
            </button>
            <button
              type="button"
              className="btn-glass interactive-press"
              onClick={() => fileInputRef.current?.click()}
            >
              Restore (.json / .xlsx)
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.xlsx,.xls"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onRestoreFile(f);
              e.target.value = '';
            }}
          />
        </section>

        {/* App Controls */}
        <section className="glass card card-animate" aria-label="Dashboard and onboarding controls">
          <h2 className="card-heading" style={{ marginBottom: 10 }}>App &amp; layout</h2>
          <div className="grid-2">
            <button
              type="button"
              className="btn-glass interactive-press"
              onClick={() => {
                void onSaveProfile({ ...profile, summaryLayout: DEFAULT_SUMMARY_LAYOUT });
                onNotify('Summary layout reset', 'info');
              }}
            >
              Reset dashboard
            </button>
            <button
              type="button"
              className="btn-glass interactive-press"
              onClick={onReplayOnboarding}
            >
              Replay onboarding
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
