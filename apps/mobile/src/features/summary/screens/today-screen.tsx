/**
 * @file 4.1 Today dashboard screen with 5.12 TargetRangePopover, Rich/Compact density, custom ranges & trend charts.
 */
import { CalendarDays, Flame, Footprints, Info, Moon, Sun } from 'lucide-react';
import { useMemo, useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { HeaderBar, MainTabDock, PageShell } from '../../../components/layout';
import {
  Badge,
  BarChart,
  Card,
  DatePicker,
  IconButton,
  ProgressBar,
  Ring,
  Skeleton,
  Sparkline,
  SyncStatusBadge,
} from '../../../components/ui';
import { useThemeStore } from '../../../lib/theme-store';
import { useSyncStore } from '../../../sync';
import { shiftIsoDate, useDashboardData } from '../hooks/use-summary';

/**
 * 4.1 Primary Today Dashboard screen wired to local SQLite daily rollups & active goal.
 */
export function TodayScreen(): ReactElement {
  const navigate = useNavigate();
  const { resolved, setPreference } = useThemeStore();
  const syncState = useSyncStore();

  const todayIso = new Date().toISOString().slice(0, 10);
  const [rangeMode, setRangeMode] = useState<'7d' | 'custom'>('7d');
  const [fromDate, setFromDate] = useState(() => shiftIsoDate(todayIso, -6));
  const [toDate, setToDate] = useState(todayIso);
  const [compact, setCompact] = useState(false);
  const [showTargetInfo, setShowTargetInfo] = useState(false);

  const effectiveFrom = rangeMode === '7d' ? shiftIsoDate(todayIso, -6) : fromDate;
  const effectiveTo = rangeMode === '7d' ? todayIso : toDate;
  const { data, isLoading } = useDashboardData(effectiveFrom, effectiveTo);

  const kcalMin = data?.goal?.kcalMin ?? 2200;
  const kcalMax = data?.goal?.kcalMax ?? 2500;
  const proteinTarget = data?.goal?.proteinG ?? 150;
  const carbsTarget = data?.goal?.carbsG ?? 250;
  const fatTarget = data?.goal?.fatG ?? 70;
  const waterGoalL = data?.goal?.waterL ?? 3.5;
  const stepsTarget = data?.goal?.stepsTarget ?? 10000;
  const targetWeight = data?.goal?.targetWeightKg ?? 75;

  const today = data?.todayRollup;
  const kcalEaten = today?.totalKcal ?? 0;
  const kcalLeft = Math.max(0, kcalMin - kcalEaten);
  const waterL = Math.round(((today?.waterMl ?? 0) / 1000) * 100) / 100;

  const chartBars = useMemo(() => {
    const rows = data?.rangeRollups ?? [];
    if (rows.length === 0) {
      return [{ label: 'Today', value: kcalEaten, tone: 'under' as const, isToday: true }];
    }
    return rows.slice(-14).map((r) => {
      const tone: 'ok' | 'under' | 'over' =
        r.totalKcal < kcalMin ? 'under' : r.totalKcal > kcalMax ? 'over' : 'ok';
      return {
        label: r.localDate === todayIso ? 'Today' : r.localDate.slice(5),
        value: r.totalKcal,
        tone,
        isToday: r.localDate === todayIso,
      };
    });
  }, [data?.rangeRollups, kcalEaten, kcalMin, kcalMax, todayIso]);

  const weightPoints = useMemo(() => {
    return (data?.allRollups ?? [])
      .filter((r) => r.weightKg !== null)
      .slice(0, 7)
      .reverse()
      .map((r) => ({ label: r.localDate.slice(5), value: Number(r.weightKg) }));
  }, [data?.allRollups]);

  const latestWeight =
    weightPoints.length > 0
      ? weightPoints[weightPoints.length - 1]!.value
      : (data?.goal?.startWeightKg ?? null);
  const remainingKg =
    latestWeight !== null ? Math.abs(Math.round((latestWeight - targetWeight) * 10) / 10) : null;

  return (
    <PageShell bottomDock={<MainTabDock activeTab="today" logTab="meal" />}>
      <HeaderBar
        title="Today"
        subtitle={`${todayIso} · ${data?.streak.totalDays ?? 0} days logged`}
        rightSlot={
          <>
            <button
              type="button"
              onClick={() => setCompact((v) => !v)}
              aria-label="Toggle compact or rich layout"
              className="cobalt-control min-h-[44px] rounded-full px-3 text-xs font-semibold text-ink"
            >
              {compact ? 'Compact' : 'Rich'}
            </button>
            <IconButton
              aria-label={resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={() => setPreference(resolved === 'dark' ? 'light' : 'dark')}
              icon={
                resolved === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />
              }
            />
            <IconButton
              aria-label="Open calendar history"
              onClick={() => navigate('/history')}
              icon={<CalendarDays className="h-4 w-4" />}
            />
          </>
        }
      />

      <div className="mb-3 flex items-center justify-between gap-2">
        <SyncStatusBadge status={syncState.status} pendingCount={syncState.pendingCount} />
        <button
          type="button"
          onClick={() => setRangeMode((m) => (m === '7d' ? 'custom' : '7d'))}
          className="cobalt-panel min-h-[36px] rounded-full px-3 text-xs font-semibold text-primary"
        >
          {rangeMode === '7d' ? 'Last 7 days' : 'Custom range'}
        </button>
      </div>

      {rangeMode === 'custom' ? (
        <Card padding="sm" className="mb-3 flex items-center justify-between gap-2">
          <DatePicker label="From" value={fromDate} onValueChange={setFromDate} />
          <DatePicker label="To" value={toDate} onValueChange={setToDate} />
        </Card>
      ) : null}

      {isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton variant="card" />
          <Skeleton variant="card" />
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          {/* Hero Calorie Ring + Macro Bars Card */}
          <Card className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-ink">
                Today · {today?.mealsCount ?? 0} meals
              </h2>
              <button
                type="button"
                aria-expanded={showTargetInfo}
                onClick={() => setShowTargetInfo((s) => !s)}
                className="cobalt-control inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-ink-muted"
              >
                <Info className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Target info</span>
              </button>
            </div>

            {/* 5.12 Target Range Info Popover */}
            {showTargetInfo ? (
              <div className="cobalt-panel rounded-md p-3 text-xs leading-relaxed text-ink-muted">
                <strong className="text-ink">kcal left</strong> counts down from your{' '}
                {kcalMin.toLocaleString()} kcal floor. Staying inside{' '}
                <strong className="text-ink">
                  {kcalMin.toLocaleString()}–{kcalMax.toLocaleString()} kcal
                </strong>{' '}
                keeps your weekly pace on track.
              </div>
            ) : null}

            <div className="flex items-center gap-4">
              <Ring value={kcalEaten} max={kcalMin} ariaLabel="Calorie progress ring">
                <span className="font-display text-2xl font-extrabold tabular-nums text-ink">
                  {kcalEaten.toLocaleString()}
                </span>
                <span className="text-[11px] font-medium text-ink-muted">
                  of {kcalMin.toLocaleString()}
                </span>
              </Ring>

              <div className="flex flex-1 flex-col gap-2">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-semibold">
                    <span className="text-ink-muted">Protein</span>
                    <span className="tabular-nums text-ink">
                      {Math.round(today?.proteinG ?? 0)} / {proteinTarget}g
                    </span>
                  </div>
                  <ProgressBar value={today?.proteinG ?? 0} max={proteinTarget} tone="protein" />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-semibold">
                    <span className="text-ink-muted">Carbs</span>
                    <span className="tabular-nums text-ink">
                      {Math.round(today?.carbsG ?? 0)} / {carbsTarget}g
                    </span>
                  </div>
                  <ProgressBar value={today?.carbsG ?? 0} max={carbsTarget} tone="carbs" />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-semibold">
                    <span className="text-ink-muted">Fat</span>
                    <span className="tabular-nums text-ink">
                      {Math.round(today?.fatG ?? 0)} / {fatTarget}g
                    </span>
                  </div>
                  <ProgressBar value={today?.fatG ?? 0} max={fatTarget} tone="fat" />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-semibold">
                    <span className="text-ink-muted">Water</span>
                    <span className="tabular-nums text-ink">
                      {waterL} / {waterGoalL} L
                    </span>
                  </div>
                  <ProgressBar value={waterL} max={waterGoalL} tone="water" />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <Badge
                tone={kcalEaten > kcalMax ? 'danger' : kcalEaten >= kcalMin ? 'success' : 'warning'}
              >
                {kcalEaten > kcalMax
                  ? `+${kcalEaten - kcalMax} kcal over`
                  : kcalEaten >= kcalMin
                    ? 'On target'
                    : `${kcalLeft.toLocaleString()} kcal left`}
              </Badge>
              <span className="text-[11px] text-ink-muted">
                Range {kcalMin.toLocaleString()}–{kcalMax.toLocaleString()} kcal
              </span>
            </div>
          </Card>

          {/* Steps + Streak 2-tile row */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => navigate('/body/steps')}
              className="cobalt-card flex flex-col gap-1.5 rounded-card p-4 text-left"
            >
              <div className="flex items-center justify-between text-ink-muted">
                <span className="text-xs font-semibold">Steps</span>
                <Footprints className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <span className="font-display text-2xl font-extrabold tabular-nums text-ink">
                {(today?.steps ?? 0).toLocaleString()}
              </span>
              <ProgressBar value={today?.steps ?? 0} max={stepsTarget} tone="primary" />
              <span className="text-[11px] text-ink-muted">
                Goal {stepsTarget.toLocaleString()}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/streak')}
              className="cobalt-card flex flex-col gap-1.5 rounded-card p-4 text-left"
            >
              <div className="flex items-center justify-between text-ink-muted">
                <span className="text-xs font-semibold">Streak</span>
                <Flame className="h-4 w-4 text-fat" aria-hidden="true" />
              </div>
              <span className="font-display text-2xl font-extrabold tabular-nums text-ink">
                {data?.streak.currentStreak ?? 0}d
              </span>
              <span className="text-[11px] text-ink-muted">
                Best {data?.streak.bestStreak ?? 0} days
              </span>
            </button>
          </div>

          {!compact ? (
            <>
              {/* Weight Sparkline Card */}
              <Card className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-xs font-semibold text-ink-muted">Latest weight</span>
                    <div className="font-display text-2xl font-extrabold tabular-nums text-ink">
                      {latestWeight !== null ? `${latestWeight.toFixed(1)} kg` : '—'}
                    </div>
                  </div>
                  {remainingKg !== null ? (
                    <Badge tone="primary">{remainingKg} kg to goal</Badge>
                  ) : null}
                </div>
                <Sparkline points={weightPoints} unit="kg" ariaLabel="Recent weight trend" />
              </Card>

              {/* Rolling Averages Card */}
              <Card className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-ink">Period averages</h2>
                  <span className="text-xs text-ink-muted">{data?.avg.daysLogged ?? 0} days</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="cobalt-panel rounded-md p-2.5">
                    <span className="block text-[11px] text-ink-muted">Calories</span>
                    <span className="font-display text-base font-bold tabular-nums text-ink">
                      {data?.avg.avgKcal.toLocaleString() ?? 0}
                    </span>
                  </div>
                  <div className="cobalt-panel rounded-md p-2.5">
                    <span className="block text-[11px] text-ink-muted">Protein</span>
                    <span className="font-display text-base font-bold tabular-nums text-protein">
                      {data?.avg.avgProteinG ?? 0}g
                    </span>
                  </div>
                  <div className="cobalt-panel rounded-md p-2.5">
                    <span className="block text-[11px] text-ink-muted">Steps</span>
                    <span className="font-display text-base font-bold tabular-nums text-ink">
                      {data?.avg.avgSteps.toLocaleString() ?? 0}
                    </span>
                  </div>
                </div>
              </Card>

              {/* Calories Trend Bar Chart */}
              <Card className="flex flex-col gap-2.5">
                <h2 className="font-display text-sm font-bold text-ink">
                  Calories vs target range
                </h2>
                <BarChart
                  bars={chartBars}
                  targetMin={kcalMin}
                  targetMax={kcalMax}
                  ariaLabel="Daily calories vs target"
                />
              </Card>
            </>
          ) : null}

          {/* Daily Rollup Table (unlimited days) */}
          <Card className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-ink">Daily rollup</h2>
              <button
                type="button"
                onClick={() => navigate('/history')}
                className="text-xs font-semibold text-primary underline"
              >
                Full calendar
              </button>
            </div>
            {(data?.allRollups ?? []).length === 0 ? (
              <p className="text-xs text-ink-muted">No days logged yet. Tap Log below to begin.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-panel-border text-[11px] text-ink-muted">
                      <th className="py-1.5 pr-2 font-semibold">Date</th>
                      <th className="py-1.5 px-2 text-right font-semibold">Kcal</th>
                      <th className="py-1.5 px-2 text-right font-semibold">P/C/F</th>
                      <th className="py-1.5 pl-2 text-right font-semibold">Wt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.allRollups ?? []).slice(0, compact ? 5 : 14).map((r) => (
                      <tr
                        key={r.localDate}
                        onClick={() => navigate(`/history/${r.localDate}`)}
                        className="cursor-pointer border-b border-panel-border/60 last:border-0 hover:bg-panel"
                      >
                        <td className="py-2 pr-2 font-medium text-ink">
                          {r.localDate.slice(5)}
                          <span className="block text-[10px] text-ink-muted">
                            {r.mealsCount} meals
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right font-semibold text-ink">
                          {r.totalKcal.toLocaleString()}
                        </td>
                        <td className="py-2 px-2 text-right text-ink-muted">
                          {Math.round(r.proteinG)}/{Math.round(r.carbsG)}/{Math.round(r.fatG)}
                        </td>
                        <td className="py-2 pl-2 text-right text-ink">
                          {r.weightKg !== null ? `${r.weightKg.toFixed(1)}` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </PageShell>
  );
}
