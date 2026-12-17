/**
 * @file Onboarding screens 3.1 (Age Gate) through 3.6 (Activity Level).
 */
import {
  computeAgeYears,
  type ActivityLevel,
  type BiologicalSex,
  type GoalType,
  type PacePreset,
} from '@nutritrack/shared';
import { useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner, Button, Card, Input, NumberField, Segmented } from '../../../components/ui';
import { cn } from '../../../lib/cn';
import { useOnboardingStore } from '../hooks/use-onboarding';
import { OnboardingStepLayout } from './onboarding-layout';

/**
 * 3.1 Adult 18+ age gate with safety message for under-18 users.
 */
export function AgeGateStep(): ReactElement {
  const navigate = useNavigate();
  const { draft, update } = useOnboardingStore();
  const [selectedAdult, setSelectedAdult] = useState(draft.isAdultConfirmed);

  return (
    <OnboardingStepLayout
      step={1}
      required
      onBack={() => navigate('/welcome')}
      footer={
        <Button
          size="lg"
          fullWidth
          disabled={!selectedAdult}
          onClick={() => {
            update({ isAdultConfirmed: true });
            navigate('/onboarding/about-you');
          }}
        >
          Continue
        </Button>
      }
    >
      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Confirm your age
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Daily calorie and weight targets are calculated using adult formulas.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          {[
            { adult: true, label: 'I am 18 or older' },
            { adult: false, label: 'I am under 18' },
          ].map((opt) => (
            <button
              key={String(opt.adult)}
              type="button"
              onClick={() => setSelectedAdult(opt.adult)}
              className={cn(
                'flex min-h-[52px] items-center justify-between rounded-md px-4 text-left text-sm font-semibold transition-all',
                selectedAdult === opt.adult
                  ? 'cobalt-control border-2 border-primary text-ink'
                  : 'cobalt-panel text-ink-muted',
              )}
            >
              <span>{opt.label}</span>
              <span
                className={cn(
                  'h-5 w-5 rounded-full',
                  selectedAdult === opt.adult ? 'border-4 border-primary' : 'border-2 border-track',
                )}
              />
            </button>
          ))}
        </div>

        {!selectedAdult ? (
          <Banner
            tone="warning"
            title="Guardian or clinician guidance needed"
            description="Automated calorie deficit targets are designed only for adults 18 and older."
          />
        ) : null}
      </Card>
    </OnboardingStepLayout>
  );
}

/**
 * 3.2 About you: display name, biological sex (for Mifflin-St Jeor), and birth date.
 */
export function AboutYouStep(): ReactElement {
  const navigate = useNavigate();
  const { draft, update } = useOnboardingStore();
  const [error, setError] = useState<string | null>(null);

  const handleNext = (): void => {
    const age = computeAgeYears(draft.birthDate);
    if (!draft.displayName.trim()) {
      setError('Enter your name to personalize your dashboard.');
      return;
    }
    if (age < 18 || age > 110) {
      setError('Please enter a valid adult date of birth (18+ years).');
      return;
    }
    setError(null);
    navigate('/onboarding/measurements');
  };

  return (
    <OnboardingStepLayout
      step={2}
      required
      onBack={() => navigate('/onboarding/age-gate')}
      footer={
        <Button size="lg" fullWidth onClick={handleNext}>
          Continue
        </Button>
      }
    >
      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            About you
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Used solely on-device to personalize your BMR and greeting.
          </p>
        </div>

        {error ? <Banner tone="danger" title="Check details" description={error} /> : null}

        <Input
          label="First name"
          placeholder="Aarav"
          value={draft.displayName}
          onChange={(e) => update({ displayName: e.target.value })}
        />

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-ink-muted">Biological sex (BMR formula)</span>
          <Segmented<BiologicalSex>
            ariaLabel="Biological sex"
            value={draft.sex}
            onValueChange={(sex) => update({ sex })}
            options={[
              { value: 'male', label: 'Male' },
              { value: 'female', label: 'Female' },
              { value: 'other', label: 'Other' },
            ]}
          />
        </div>

        <Input
          label="Date of birth"
          type="date"
          value={draft.birthDate}
          onChange={(e) => update({ birthDate: e.target.value })}
        />
      </Card>
    </OnboardingStepLayout>
  );
}

/**
 * 3.3 Body measurements: height (cm) and current weight (kg).
 */
export function MeasurementsStep(): ReactElement {
  const navigate = useNavigate();
  const { draft, update } = useOnboardingStore();
  const [error, setError] = useState<string | null>(null);

  const handleNext = (): void => {
    if (draft.heightCm < 90 || draft.heightCm > 260) {
      setError('Height must be between 90 cm and 260 cm.');
      return;
    }
    if (draft.currentWeightKg < 25 || draft.currentWeightKg > 400) {
      setError('Weight must be between 25 kg and 400 kg.');
      return;
    }
    setError(null);
    navigate('/onboarding/goal');
  };

  return (
    <OnboardingStepLayout
      step={3}
      required
      onBack={() => navigate('/onboarding/about-you')}
      footer={
        <Button size="lg" fullWidth onClick={handleNext}>
          Continue
        </Button>
      }
    >
      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Body measurements
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Establishes your baseline BMR and hydration target.
          </p>
        </div>

        {error ? <Banner tone="danger" title="Out of range" description={error} /> : null}

        <NumberField
          label="Height"
          unit="cm"
          min={90}
          max={260}
          step={1}
          showSteppers
          value={draft.heightCm}
          onValueChange={(v) => update({ heightCm: Number(v) || 170 })}
        />

        <NumberField
          label="Current weight"
          unit="kg"
          min={25}
          max={400}
          step={0.5}
          showSteppers
          value={draft.currentWeightKg}
          onValueChange={(v) => update({ currentWeightKg: Number(v) || 70 })}
        />
      </Card>
    </OnboardingStepLayout>
  );
}

/**
 * 3.4 Primary weight goal and target weight with BMI safety rail check.
 */
export function GoalStep(): ReactElement {
  const navigate = useNavigate();
  const { draft, update } = useOnboardingStore();

  const bmiAtTarget = draft.targetWeightKg / Math.pow(Math.max(1, draft.heightCm) / 100, 2);
  const lowBmiWarning = draft.goalType === 'lose' && bmiAtTarget < 18.5;

  return (
    <OnboardingStepLayout
      step={4}
      required
      onBack={() => navigate('/onboarding/measurements')}
      footer={
        <Button size="lg" fullWidth onClick={() => navigate('/onboarding/pace')}>
          Continue
        </Button>
      }
    >
      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Your weight goal
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Everything else — calories, protein, carbs, fat, water &amp; steps — auto-calculates.
          </p>
        </div>

        <Segmented<GoalType>
          ariaLabel="Goal type"
          value={draft.goalType}
          onValueChange={(goalType) => update({ goalType })}
          options={[
            { value: 'lose', label: 'Lose fat' },
            { value: 'maintain', label: 'Maintain' },
            { value: 'gain', label: 'Build / Gain' },
          ]}
        />

        {draft.goalType !== 'maintain' ? (
          <NumberField
            label="Target weight"
            unit="kg"
            min={25}
            max={400}
            step={0.5}
            showSteppers
            value={draft.targetWeightKg}
            onValueChange={(v) => update({ targetWeightKg: Number(v) || draft.currentWeightKg })}
          />
        ) : null}

        {lowBmiWarning ? (
          <Banner
            tone="warning"
            title="Below healthy BMI 18.5"
            description="Your target weight places BMI below 18.5. Consider raising your target weight or consulting a clinician."
          />
        ) : null}
      </Card>
    </OnboardingStepLayout>
  );
}

/**
 * 3.5 Weekly pace selector with safe pace-cap recommendations.
 */
export function PaceStep(): ReactElement {
  const navigate = useNavigate();
  const { draft, update } = useOnboardingStore();

  const presets: ReadonlyArray<{ id: PacePreset; title: string; subtitle: string }> = [
    { id: 'gentle', title: 'Gentle', subtitle: '0.25 – 0.50 kg/week · Minimal hunger' },
    {
      id: 'moderate',
      title: 'Moderate (Recommended)',
      subtitle: '0.50 – 0.85 kg/week · Sustainable',
    },
    { id: 'faster', title: 'Faster', subtitle: 'Up to 1.0% body weight/week · Focused' },
  ];

  return (
    <OnboardingStepLayout
      step={5}
      required
      onBack={() => navigate('/onboarding/goal')}
      footer={
        <Button size="lg" fullWidth onClick={() => navigate('/onboarding/activity')}>
          Continue
        </Button>
      }
    >
      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Choose your pace
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Capped at 1.0% body weight/week with a safe calorie floor.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => update({ pacePreset: p.id })}
              className={cn(
                'flex min-h-[58px] flex-col justify-center rounded-md px-4 py-2.5 text-left transition-all',
                draft.pacePreset === p.id
                  ? 'cobalt-control border-2 border-primary'
                  : 'cobalt-panel',
              )}
            >
              <span className="text-sm font-bold text-ink">{p.title}</span>
              <span className="text-xs text-ink-muted">{p.subtitle}</span>
            </button>
          ))}
        </div>
      </Card>
    </OnboardingStepLayout>
  );
}

/**
 * 3.6 Activity level selector powering TDEE multiplier.
 */
export function ActivityStep(): ReactElement {
  const navigate = useNavigate();
  const { draft, update } = useOnboardingStore();

  const levels: ReadonlyArray<{ id: ActivityLevel; title: string; subtitle: string }> = [
    { id: 'sedentary', title: 'Sedentary', subtitle: 'Desk work · < 5,000 steps/day' },
    { id: 'light', title: 'Lightly active', subtitle: 'Daily walks · 1–3 light workouts/wk' },
    { id: 'moderate', title: 'Moderately active', subtitle: 'Active routine · 3–5 workouts/wk' },
    { id: 'very_active', title: 'Very active', subtitle: 'Heavy training or physical job' },
  ];

  return (
    <OnboardingStepLayout
      step={6}
      required
      onBack={() => navigate('/onboarding/pace')}
      footer={
        <Button size="lg" fullWidth onClick={() => navigate('/onboarding/food-prefs')}>
          Continue
        </Button>
      }
    >
      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Activity level
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Sets your TDEE baseline and daily step target.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          {levels.map((lvl) => (
            <button
              key={lvl.id}
              type="button"
              onClick={() => update({ activityLevel: lvl.id })}
              className={cn(
                'flex min-h-[58px] flex-col justify-center rounded-md px-4 py-2.5 text-left transition-all',
                draft.activityLevel === lvl.id
                  ? 'cobalt-control border-2 border-primary'
                  : 'cobalt-panel',
              )}
            >
              <span className="text-sm font-bold text-ink">{lvl.title}</span>
              <span className="text-xs text-ink-muted">{lvl.subtitle}</span>
            </button>
          ))}
        </div>
      </Card>
    </OnboardingStepLayout>
  );
}
