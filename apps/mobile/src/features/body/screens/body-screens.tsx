/**
 * @file 4.3 Body Weight, 4.4 Body Water, and 4.5 Body Steps screens with live metabolic metrics.
 */
import { calculateStepMetrics } from '@nutritrack/shared';
import { Droplets, Footprints, Scale } from 'lucide-react';
import { type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { HeaderBar, MainTabDock, PageShell } from '../../../components/layout';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ListRow,
  ProgressBar,
  Segmented,
  Sparkline,
} from '../../../components/ui';
import { useLogSheetStore } from '../../../lib/log-sheet-store';
import { shiftIsoDate, useDashboardData } from '../../summary';
import { useBodyMetrics, useQuickWaterMutation } from '../hooks/use-body';

type BodySubTab = 'weight' | 'water' | 'steps';

function BodyTabSwitcher({ active }: { active: BodySubTab }): ReactElement {
  const navigate = useNavigate();
  const routes: Record<BodySubTab, string> = {
    weight: '/body',
    water: '/body/water',
    steps: '/body/steps',
  };
  return (
    <Segmented<BodySubTab>
      ariaLabel="Body metric section"
      value={active}
      onValueChange={(next) => navigate(routes[next])}
      options={[
        { value: 'weight', label: 'Weight' },
        { value: 'water', label: 'Water' },
        { value: 'steps', label: 'Steps' },
      ]}
      className="mb-3.5"
    />
  );
}

/**
 * 4.3 Body Weight tracking screen with tight-Y Sparkline and check-in log history.
 */
export function BodyWeightScreen(): ReactElement {
  const todayIso = new Date().toISOString().slice(0, 10);
  const { data: dash } = useDashboardData(shiftIsoDate(todayIso, -30), todayIso);
  const { data: body } = useBodyMetrics(todayIso);
  const openSheet = useLogSheetStore((s) => s.openSheet);

  const weights = body?.weights ?? [];
  const latestKg = weights[0]?.weightKg ?? dash?.goal?.startWeightKg ?? null;
  const targetKg = dash?.goal?.targetWeightKg ?? 75;
  const points = weights
    .slice(0, 7)
    .reverse()
    .map((w) => ({ label: w.localDate.slice(5), value: w.weightKg }));

  return (
    <PageShell bottomDock={<MainTabDock activeTab="body" logTab="weight" />}>
      <HeaderBar title="Body" subtitle="Weight trend & goal distance" />
      <BodyTabSwitcher active="weight" />

      <div className="flex flex-col gap-3.5">
        <Card className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="text-xs font-semibold text-ink-muted">Current weight</span>
              <p className="font-display text-3xl font-extrabold tabular-nums text-ink">
                {latestKg !== null ? `${latestKg.toFixed(1)} kg` : '—'}
              </p>
            </div>
            <Badge tone="primary">Goal {targetKg.toFixed(1)} kg</Badge>
          </div>
          <Sparkline points={points} unit="kg" ariaLabel="Weight check-in sparkline" />
        </Card>

        {weights.length === 0 ? (
          <EmptyState
            icon={<Scale className="h-5 w-5" aria-hidden="true" />}
            title="No weigh-ins yet"
            description="Log your morning weight to unlock 7-day trend smoothing."
            actionLabel="Log weight"
            onAction={() => openSheet('weight', todayIso)}
          />
        ) : (
          <div className="flex flex-col gap-2">
            {weights.map((w) => (
              <ListRow
                key={w.id}
                title={`${w.weightKg.toFixed(2)} kg`}
                subtitle={`${w.localDate}${w.notes ? ` · ${w.notes}` : ''}`}
              />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

/**
 * 4.4 Body Hydration screen with quick +250ml / +500ml buttons and daily log.
 */
export function BodyWaterScreen(): ReactElement {
  const todayIso = new Date().toISOString().slice(0, 10);
  const { data: dash } = useDashboardData(todayIso, todayIso);
  const { data: body } = useBodyMetrics(todayIso);
  const quickWater = useQuickWaterMutation(todayIso);

  const waterGoalMl = Math.round((dash?.goal?.waterL ?? 3.5) * 1000);
  const totalMl = body?.totalWaterMl ?? 0;
  const logs = body?.waterToday ?? [];

  return (
    <PageShell bottomDock={<MainTabDock activeTab="body" logTab="water" />}>
      <HeaderBar title="Body" subtitle="Daily hydration progress" />
      <BodyTabSwitcher active="water" />

      <div className="flex flex-col gap-3.5">
        <Card className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="text-xs font-semibold text-ink-muted">Today&apos;s intake</span>
              <p className="font-display text-3xl font-extrabold tabular-nums text-water">
                {(totalMl / 1000).toFixed(2)} L
              </p>
            </div>
            <span className="text-xs text-ink-muted">Goal {(waterGoalMl / 1000).toFixed(2)} L</span>
          </div>
          <ProgressBar value={totalMl} max={waterGoalMl} tone="water" height="md" />
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button
              variant="secondary"
              size="sm"
              loading={quickWater.isPending}
              onClick={() => quickWater.mutate(250)}
            >
              +250 ml cup
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={quickWater.isPending}
              onClick={() => quickWater.mutate(500)}
            >
              +500 ml bottle
            </Button>
          </div>
        </Card>

        {logs.length === 0 ? (
          <EmptyState
            icon={<Droplets className="h-5 w-5" aria-hidden="true" />}
            title="No water logged today"
            description="Use quick-add cups above or the floating Log button."
          />
        ) : (
          <div className="flex flex-col gap-2">
            {logs.map((item) => (
              <ListRow
                key={item.id}
                title={`${item.amountMl} ml`}
                subtitle={item.label || item.loggedAt.slice(11, 16)}
              />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

/**
 * 4.5 Body Steps screen displaying steps, distance (km), active burn & estimated daily burn.
 */
export function BodyStepsScreen(): ReactElement {
  const todayIso = new Date().toISOString().slice(0, 10);
  const { data: dash } = useDashboardData(todayIso, todayIso);
  const { data: body } = useBodyMetrics(todayIso);
  const openSheet = useLogSheetStore((s) => s.openSheet);

  const todaySteps = body?.todaySteps ?? 0;
  const stepsGoal = dash?.goal?.stepsTarget ?? 10000;
  const currentWeight = body?.weights[0]?.weightKg ?? dash?.goal?.startWeightKg ?? 80;
  const tdee = dash?.goal?.kcalMax ?? 2400;
  const stepMetrics = calculateStepMetrics(todaySteps, currentWeight, tdee);
  const history = body?.stepsHistory ?? [];

  return (
    <PageShell bottomDock={<MainTabDock activeTab="body" logTab="steps" />}>
      <HeaderBar title="Body" subtitle="Steps, distance & active burn" />
      <BodyTabSwitcher active="steps" />

      <div className="flex flex-col gap-3.5">
        <Card className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="text-xs font-semibold text-ink-muted">Today&apos;s steps</span>
              <p className="font-display text-3xl font-extrabold tabular-nums text-primary">
                {todaySteps.toLocaleString()}
              </p>
            </div>
            <span className="text-xs text-ink-muted">Goal {stepsGoal.toLocaleString()}</span>
          </div>
          <ProgressBar value={todaySteps} max={stepsGoal} tone="primary" height="md" />

          <div className="grid grid-cols-3 gap-2 pt-1 text-center">
            <div className="cobalt-panel rounded-md p-2.5">
              <span className="block text-[11px] text-ink-muted">Distance</span>
              <span className="font-display text-sm font-bold tabular-nums text-ink">
                {stepMetrics.distanceKm} km
              </span>
            </div>
            <div className="cobalt-panel rounded-md p-2.5">
              <span className="block text-[11px] text-ink-muted">Active burn</span>
              <span className="font-display text-sm font-bold tabular-nums text-fat">
                {stepMetrics.activeBurnKcal} kcal
              </span>
            </div>
            <div className="cobalt-panel rounded-md p-2.5">
              <span className="block text-[11px] text-ink-muted">Active min</span>
              <span className="font-display text-sm font-bold tabular-nums text-ink">
                {stepMetrics.activeMin} min
              </span>
            </div>
          </div>
        </Card>

        {history.length === 0 ? (
          <EmptyState
            icon={<Footprints className="h-5 w-5" aria-hidden="true" />}
            title="No step entries yet"
            description="Tap Log below to add walks or set today's pedometer total."
            actionLabel="Log steps"
            onAction={() => openSheet('steps', todayIso)}
          />
        ) : (
          <div className="flex flex-col gap-2">
            {history.map((s) => (
              <ListRow
                key={s.id}
                title={`${s.steps.toLocaleString()} steps`}
                subtitle={`${s.localDate} · ${s.source}`}
                trailing={
                  <Badge tone="neutral">
                    {calculateStepMetrics(s.steps, currentWeight, tdee).distanceKm} km
                  </Badge>
                }
              />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}
