/**
 * @file Onboarding screens 3.7 (Food Preferences) through 3.13 (Coach Mark Tour Overlay).
 */
import { CheckCircle2, Droplets, KeyRound, Sparkles, Utensils } from 'lucide-react';
import { useMemo, useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner, Button, Card, Chip, Input, Switch, showToast } from '../../../components/ui';
import {
  commitOnboardingPlan,
  computeDraftTargets,
  useOnboardingStore,
} from '../hooks/use-onboarding';
import { OnboardingStepLayout } from './onboarding-layout';

/**
 * 3.7 Optional dietary and cuisine preferences.
 */
export function FoodPrefsStep(): ReactElement {
  const navigate = useNavigate();
  const { draft, update } = useOnboardingStore();

  const diets = ['Standard', 'Vegetarian', 'Eggetarian', 'High Protein', 'Vegan'];
  const cuisines = ['Indian / Homemade', 'Balanced Global', 'North Indian', 'South Indian'];

  return (
    <OnboardingStepLayout
      step={7}
      required={false}
      onBack={() => navigate('/onboarding/activity')}
      onSkip={() => navigate('/onboarding/rhythm')}
      footer={
        <Button size="lg" fullWidth onClick={() => navigate('/onboarding/rhythm')}>
          Continue
        </Button>
      }
    >
      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Food preferences
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Helps Gemini tailor portion &amp; food assumptions.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-ink-muted">Diet pattern</span>
          <div className="flex flex-wrap gap-2">
            {diets.map((d) => (
              <Chip
                key={d}
                selected={draft.dietPreference === d}
                onClick={() => update({ dietPreference: d })}
              >
                {d}
              </Chip>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-ink-muted">Primary cuisine</span>
          <div className="flex flex-wrap gap-2">
            {cuisines.map((c) => (
              <Chip
                key={c}
                selected={draft.cuisineFocus === c}
                onClick={() => update({ cuisineFocus: c })}
              >
                {c}
              </Chip>
            ))}
          </div>
        </div>
      </Card>
    </OnboardingStepLayout>
  );
}

/**
 * 3.8 Optional daily meal rhythm step.
 */
export function DailyRhythmStep(): ReactElement {
  const navigate = useNavigate();
  const { draft, update } = useOnboardingStore();
  const rhythms = ['3 meals + 1 snack', '3 balanced meals', '4 smaller meals', 'Intermittent 16:8'];

  return (
    <OnboardingStepLayout
      step={8}
      required={false}
      onBack={() => navigate('/onboarding/food-prefs')}
      onSkip={() => navigate('/onboarding/reminders')}
      footer={
        <Button size="lg" fullWidth onClick={() => navigate('/onboarding/reminders')}>
          Continue
        </Button>
      }
    >
      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Daily eating rhythm
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Guides default meal slots throughout your day.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {rhythms.map((r) => (
            <Chip
              key={r}
              selected={draft.mealRhythm === r}
              onClick={() => update({ mealRhythm: r })}
            >
              {r}
            </Chip>
          ))}
        </div>
      </Card>
    </OnboardingStepLayout>
  );
}

/**
 * 3.9 Optional reminder toggles.
 */
export function RemindersStep(): ReactElement {
  const navigate = useNavigate();
  const { draft, update } = useOnboardingStore();

  return (
    <OnboardingStepLayout
      step={9}
      required={false}
      onBack={() => navigate('/onboarding/rhythm')}
      onSkip={() => navigate('/onboarding/smart-log')}
      footer={
        <Button size="lg" fullWidth onClick={() => navigate('/onboarding/smart-log')}>
          Continue
        </Button>
      }
    >
      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Gentle reminders
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Local notifications only — adjust or mute anytime.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <div className="cobalt-panel flex items-center justify-between rounded-md p-3.5">
            <div className="flex items-center gap-2.5">
              <Utensils className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="text-sm font-semibold text-ink">Meal logs</span>
            </div>
            <Switch
              checked={draft.remindersMeals}
              onCheckedChange={(v) => update({ remindersMeals: v })}
              ariaLabel="Toggle meal log reminders"
            />
          </div>
          <div className="cobalt-panel flex items-center justify-between rounded-md p-3.5">
            <div className="flex items-center gap-2.5">
              <Droplets className="h-4 w-4 text-water" aria-hidden="true" />
              <span className="text-sm font-semibold text-ink">Hydration check-ins</span>
            </div>
            <Switch
              checked={draft.remindersWater}
              onCheckedChange={(v) => update({ remindersWater: v })}
              ariaLabel="Toggle water reminders"
            />
          </div>
        </div>
      </Card>
    </OnboardingStepLayout>
  );
}

/**
 * 3.10 Optional free Google AI Studio Gemini API key setup (stored in Keystore only).
 */
export function SmartLogSetupStep(): ReactElement {
  const navigate = useNavigate();
  const { draft, update } = useOnboardingStore();

  return (
    <OnboardingStepLayout
      step={10}
      required={false}
      onBack={() => navigate('/onboarding/reminders')}
      onSkip={() => navigate('/onboarding/plan')}
      footer={
        <Button size="lg" fullWidth onClick={() => navigate('/onboarding/plan')}>
          Calculate my plan
        </Button>
      }
    >
      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Smart Log with Gemini
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Paste a free Google AI Studio API key to analyze unknown foods and photos. Known foods
            already resolve offline for zero cost.
          </p>
        </div>

        <Input
          label="Google AI Studio API key (optional)"
          type="password"
          placeholder="AIza..."
          leftAdornment={<KeyRound className="h-4 w-4" aria-hidden="true" />}
          value={draft.geminiApiKeyDraft}
          onChange={(e) => update({ geminiApiKeyDraft: e.target.value })}
        />

        <Banner
          tone="info"
          title="Keystore & Privacy"
          description="Your key stays in Android Keystore, never uploaded to any NutriTrack database."
        />
      </Card>
    </OnboardingStepLayout>
  );
}

/**
 * 3.11 Personalized targets preview & SQLite persistence step.
 */
export function YourPlanStep(): ReactElement {
  const navigate = useNavigate();
  const { draft } = useOnboardingStore();
  const [saving, setSaving] = useState(false);

  const plan = useMemo(() => computeDraftTargets(draft), [draft]);

  const handleSave = async (): Promise<void> => {
    setSaving(true);
    try {
      await commitOnboardingPlan(draft);
      navigate('/onboarding/all-set', { replace: true });
    } catch {
      showToast('Failed to save plan', { tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <OnboardingStepLayout
      step={11}
      required
      onBack={() => navigate('/onboarding/smart-log')}
      footer={
        <Button size="lg" fullWidth loading={saving} onClick={handleSave}>
          Save &amp; start tracking
        </Button>
      }
    >
      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Your custom plan
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Auto-calculated via Mifflin-St Jeor ({plan.tdeeKcal.toLocaleString()} kcal TDEE).
          </p>
        </div>

        <div className="cobalt-panel flex flex-col gap-1 rounded-lg p-4 text-center">
          <span className="text-xs font-semibold text-ink-muted">Daily calorie target</span>
          <span className="font-display text-3xl font-extrabold tabular-nums text-primary">
            {plan.kcalMin.toLocaleString()} – {plan.kcalMax.toLocaleString()} kcal
          </span>
          <span className="text-xs text-ink-muted">
            Pace {plan.weeklyPaceMinKg.toFixed(2)} – {plan.weeklyPaceMaxKg.toFixed(2)} kg/wk ·
            Target BMI {plan.targetBmi.toFixed(1)}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="cobalt-panel rounded-md p-3 text-center">
            <span className="block text-[11px] font-semibold text-ink-muted">Protein</span>
            <span className="font-display text-lg font-bold text-protein">{plan.proteinG}g</span>
          </div>
          <div className="cobalt-panel rounded-md p-3 text-center">
            <span className="block text-[11px] font-semibold text-ink-muted">Carbs</span>
            <span className="font-display text-lg font-bold text-carbs">{plan.carbsG}g</span>
          </div>
          <div className="cobalt-panel rounded-md p-3 text-center">
            <span className="block text-[11px] font-semibold text-ink-muted">Fat</span>
            <span className="font-display text-lg font-bold text-fat">{plan.fatG}g</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="cobalt-panel rounded-md p-3 text-center">
            <span className="block text-[11px] font-semibold text-ink-muted">Water goal</span>
            <span className="font-display text-base font-bold text-water">{plan.waterL} L</span>
          </div>
          <div className="cobalt-panel rounded-md p-3 text-center">
            <span className="block text-[11px] font-semibold text-ink-muted">Steps goal</span>
            <span className="font-display text-base font-bold text-ink">
              {plan.stepsTarget.toLocaleString()}
            </span>
          </div>
        </div>

        {plan.floorApplied || plan.paceWarning || plan.lowBmiWarning ? (
          <Banner
            tone="warning"
            title="Safety adjustment applied"
            description={
              plan.lowBmiWarning
                ? 'Target BMI falls below 18.5; consider consulting a clinician.'
                : plan.floorApplied
                  ? 'Minimum safe adult calorie floor enforced.'
                  : 'Weekly pace capped at 1.0% body weight per week.'
            }
          />
        ) : null}
      </Card>
    </OnboardingStepLayout>
  );
}

/**
 * 3.12 Onboarding complete screen.
 */
export function AllSetStep(): ReactElement {
  const navigate = useNavigate();
  const { draft } = useOnboardingStore();

  return (
    <OnboardingStepLayout
      step={12}
      required
      footer={
        <Button size="lg" fullWidth onClick={() => navigate('/today?tour=1', { replace: true })}>
          Open Today dashboard
        </Button>
      }
    >
      <Card className="flex flex-col items-center gap-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-success-bg text-success">
          <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-ink">
          You&apos;re all set, {draft.displayName.trim() || 'friend'}!
        </h1>
        <p className="text-sm text-ink-muted">
          Your encrypted local database and clinical nutrition plan are ready. Unlimited days, zero
          lock-in.
        </p>
      </Card>
    </OnboardingStepLayout>
  );
}

/**
 * 3.13 Optional 3-card interactive coach mark tour overlay on `/today?tour=1`.
 */
export function CoachMarkTourOverlay({ onFinish }: { onFinish: () => void }): ReactElement {
  const [stepIdx, setStepIdx] = useState(0);
  const tips = [
    {
      title: '1. Live daily targets',
      body: 'Your calorie ring and P/C/F bars update immediately after every meal and weight check-in.',
    },
    {
      title: '2. One Log button everywhere',
      body: 'Tap the floating Log pill anytime to add meals, water, steps, or weight from any screen.',
    },
    {
      title: '3. Offline-first food resolver',
      body: 'Known foods match in milliseconds with zero network; Gemini only fills unknown foods or photos.',
    },
  ];
  const current = tips[stepIdx]!;

  return (
    <div
      role="dialog"
      aria-label="Quick app tour"
      className="cobalt-scrim fixed inset-0 z-50 flex items-end justify-center p-4 pb-28"
    >
      <Card className="w-full max-w-md animate-cobalt-enter">
        <div className="flex items-center gap-2 text-primary">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span className="text-xs font-bold uppercase tracking-wider">Quick Tour</span>
        </div>
        <h2 className="mt-1 font-display text-lg font-extrabold text-ink">{current.title}</h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">{current.body}</p>
        <div className="mt-4 flex justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={onFinish}>
            Skip tour
          </Button>
          {stepIdx < tips.length - 1 ? (
            <Button size="sm" onClick={() => setStepIdx((i) => i + 1)}>
              Next tip
            </Button>
          ) : (
            <Button size="sm" onClick={onFinish}>
              Got it
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
