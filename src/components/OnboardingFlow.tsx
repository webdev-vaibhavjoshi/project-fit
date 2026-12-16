import { useState } from 'react';
import type { NutritionTargets } from '../types/nutrition';
import { calculateTargetsFromWeight } from '../utils/targets';
import { DEFAULT_PROFILE } from '../db/storage';

interface OnboardingFlowProps {
  initialWeightKg: number;
  initialTargetWeightKg: number;
  initialApiKey: string;
  onComplete: (opts: {
    currentWeightKg: number;
    targetWeightKg: number;
    apiKey: string;
  }) => Promise<void>;
}

export function OnboardingFlow({
  initialWeightKg,
  initialTargetWeightKg,
  initialApiKey,
  onComplete,
}: OnboardingFlowProps) {
  const [step, setStep] = useState(0);
  const [currentWtStr, setCurrentWtStr] = useState(String(initialWeightKg));
  const [targetWtStr, setTargetWtStr] = useState(String(initialTargetWeightKg));
  const [apiKey, setApiKey] = useState(initialApiKey);
  const [saving, setSaving] = useState(false);

  const curW = Math.max(35, Number(currentWtStr) || initialWeightKg);
  const tgtW = Math.max(35, Number(targetWtStr) || initialTargetWeightKg);
  const preview: NutritionTargets = calculateTargetsFromWeight(curW, {
    ...DEFAULT_PROFILE,
    targetWeightKg: tgtW,
  });

  async function handleFinish() {
    setSaving(true);
    try {
      await onComplete({
        currentWeightKg: Number(curW.toFixed(2)),
        targetWeightKg: Number(tgtW.toFixed(1)),
        apiKey: apiKey.trim(),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="onboarding-shell screen-animate">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="chip chip-lg chip-neutral">Step {step + 1} of 3</span>
        <button
          type="button"
          className="ghost-icon-btn"
          style={{ width: 'auto', padding: '0 12px', fontSize: 13, fontWeight: 600 }}
          onClick={() => void handleFinish()}
        >
          Skip
        </button>
      </div>

      {step === 0 && (
        <section className="glass card card-animate" aria-label="Welcome">
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 'var(--r-pill)',
              display: 'grid',
              placeItems: 'center',
              marginBottom: 14,
              color: 'var(--btn-accent-fg)',
            }}
            className="fill-accent"
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z" />
            </svg>
          </div>
          <h1 className="num" style={{ fontSize: 28, lineHeight: '34px', margin: '0 0 8px' }}>
            NutriTrack AI
          </h1>
          <p className="muted-note" style={{ fontSize: 14, lineHeight: '21px', margin: '0 0 14px' }}>
            Log unlimited days of meals, body weight, steps, and water — with real-time clinical target math and Excel export.
          </p>
          <div className="two-tiles">
            <div className="glass tile">
              <div className="card-kicker">AI Lookup</div>
              <div className="num" style={{ fontSize: 16, marginTop: 4 }}>Gemini Flash</div>
            </div>
            <div className="tile-dark">
              <div className="card-kicker">History</div>
              <div className="num" style={{ fontSize: 16, marginTop: 4 }}>Unlimited Days</div>
            </div>
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="glass card card-animate" aria-label="Weight goals">
          <h1 className="num" style={{ fontSize: 24, lineHeight: '30px', margin: '0 0 6px' }}>
            Set your weight goal
          </h1>
          <p className="muted-note" style={{ margin: '0 0 14px' }}>
            Only your weight is needed — calories, macros, water, and steps auto-calculate in real time.
          </p>

          <div className="grid-2" style={{ marginBottom: 14 }}>
            <div>
              <label className="field-label" htmlFor="onbCurWt">
                Current weight (kg)
              </label>
              <input
                id="onbCurWt"
                type="number"
                step="0.1"
                className="glass-input"
                value={currentWtStr}
                onChange={(e) => setCurrentWtStr(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="onbTgtWt">
                Target weight (kg)
              </label>
              <input
                id="onbTgtWt"
                type="number"
                step="0.5"
                className="glass-input"
                value={targetWtStr}
                onChange={(e) => setTargetWtStr(e.target.value)}
              />
            </div>
          </div>

          <div className="card-divider-footer">
            <div style={{ fontWeight: 600, color: 'var(--ink)', marginBottom: 8 }}>
              Your live daily targets
            </div>
            <div className="avg-grid" style={{ marginTop: 4 }}>
              <div className="avg-cell-top">
                <div className="avg-label">Calories</div>
                <div className="num" style={{ fontSize: 15 }}>
                  {preview.kcalMin.toLocaleString()}&ndash;{preview.kcalMax.toLocaleString()}
                </div>
              </div>
              <div className="avg-cell-top">
                <div className="avg-label">Protein</div>
                <div className="num" style={{ fontSize: 15 }}>{preview.proteinGoal}g</div>
              </div>
              <div className="avg-cell-top">
                <div className="avg-label">Water</div>
                <div className="num" style={{ fontSize: 15 }}>{preview.waterGoalL} L</div>
              </div>
              <div className="avg-cell-bot">
                <div className="avg-label">Carbs</div>
                <div className="num" style={{ fontSize: 15 }}>{preview.carbsGoal}g</div>
              </div>
              <div className="avg-cell-bot">
                <div className="avg-label">Fat</div>
                <div className="num" style={{ fontSize: 15 }}>{preview.fatGoal}g</div>
              </div>
              <div className="avg-cell-bot">
                <div className="avg-label">Steps</div>
                <div className="num" style={{ fontSize: 15 }}>{preview.targetSteps.toLocaleString()}</div>
              </div>
            </div>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="glass card card-animate" aria-label="Gemini free setup">
          <h1 className="num" style={{ fontSize: 24, lineHeight: '30px', margin: '0 0 6px' }}>
            Free Gemini AI (Optional)
          </h1>
          <p className="muted-note" style={{ margin: '0 0 12px' }}>
            Paste a free Google AI Studio key for automatic meal nutrition estimates, or add it anytime in Settings.
          </p>
          <label className="field-label" htmlFor="onbGeminiKey">
            Google AI Studio API key
          </label>
          <input
            id="onbGeminiKey"
            type="password"
            className="glass-input"
            placeholder="AIza... (optional)"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
          <ol className="step-list">
            <li>Open <strong>aistudio.google.com</strong> (free, no card).</li>
            <li>Tap <strong>Get API key &rarr; Create API key</strong>.</li>
            <li>Stored locally on your device only.</li>
          </ol>
        </section>
      )}

      <div>
        <div className="onb-dots" style={{ marginBottom: 16 }}>
          {[0, 1, 2].map((i) => (
            <span key={i} className={`onb-dot ${step === i ? 'is-active' : ''}`} />
          ))}
        </div>
        <div className="input-row">
          {step > 0 && (
            <button type="button" className="btn-glass" onClick={() => setStep((s) => s - 1)}>
              Back
            </button>
          )}
          {step < 2 ? (
            <button
              type="button"
              className="btn-primary"
              style={{ flex: 1 }}
              onClick={() => setStep((s) => s + 1)}
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              className="btn-accent"
              style={{ flex: 1 }}
              disabled={saving}
              onClick={() => void handleFinish()}
            >
              {saving ? 'Starting...' : 'Start tracking'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
