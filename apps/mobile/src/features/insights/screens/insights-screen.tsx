/**
 * @file 4.6 Insights analytics screen summarizing adherence, rolling averages & plain takeaways.
 */
import { BarChart3 } from 'lucide-react';
import { useMemo, useState, type ReactElement } from 'react';
import { HeaderBar, MainTabDock, PageShell } from '../../../components/layout';
import { BarChart, Card, EmptyState, Segmented } from '../../../components/ui';
import { shiftIsoDate, useDashboardData } from '../../summary';

/**
 * 4.6 Weekly & Monthly Insights screen computed from real SQLite rollups.
 */
export function InsightsScreen(): ReactElement {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [windowDays, setWindowDays] = useState<'7' | '30'>('7');
  const fromDate = shiftIsoDate(todayIso, -(Number(windowDays) - 1));
  const { data } = useDashboardData(fromDate, todayIso);

  const rollups = useMemo(() => data?.rangeRollups ?? [], [data?.rangeRollups]);
  const kcalMin = data?.goal?.kcalMin ?? 2200;
  const kcalMax = data?.goal?.kcalMax ?? 2500;

  const takeaways = useMemo(() => {
    if (rollups.length === 0) return [];
    const lines: string[] = [];
    const avgK = data?.avg.avgKcal ?? 0;
    if (avgK >= kcalMin && avgK <= kcalMax) {
      lines.push(
        `Your ${windowDays}-day average (${avgK.toLocaleString()} kcal) sits cleanly inside your target range.`,
      );
    } else if (avgK < kcalMin) {
      lines.push(
        `Your average (${avgK.toLocaleString()} kcal) is ${kcalMin - avgK} kcal under floor — watch recovery energy.`,
      );
    } else {
      lines.push(
        `Your average (${avgK.toLocaleString()} kcal) is ${avgK - kcalMax} kcal above range.`,
      );
    }

    const avgP = data?.avg.avgProteinG ?? 0;
    const targetP = data?.goal?.proteinG ?? 150;
    if (avgP < targetP * 0.85) {
      lines.push(
        `Protein averages ${avgP}g vs ${targetP}g goal — consider whey, paneer, eggs, or curd.`,
      );
    } else {
      lines.push(`Protein adherence is strong at ${avgP}g/day against your ${targetP}g goal.`);
    }
    return lines;
  }, [
    rollups.length,
    data?.avg.avgKcal,
    data?.avg.avgProteinG,
    data?.goal?.proteinG,
    kcalMin,
    kcalMax,
    windowDays,
  ]);

  return (
    <PageShell bottomDock={<MainTabDock activeTab="insights" logTab="meal" />}>
      <HeaderBar title="Insights" subtitle={`Last ${windowDays} days overview`} />

      <Segmented<'7' | '30'>
        ariaLabel="Insights window"
        value={windowDays}
        onValueChange={setWindowDays}
        options={[
          { value: '7', label: '7 days' },
          { value: '30', label: '30 days' },
        ]}
        className="mb-3.5"
      />

      {rollups.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
          title="Not enough logs yet"
          description="Log meals, water, and steps across a few days to unlock averages and takeaways."
        />
      ) : (
        <div className="flex flex-col gap-3.5">
          <Card className="grid grid-cols-2 gap-3">
            <div className="cobalt-panel rounded-md p-3">
              <span className="block text-[11px] text-ink-muted">Average calories</span>
              <span className="font-display text-xl font-extrabold tabular-nums text-ink">
                {data?.avg.avgKcal.toLocaleString()}
              </span>
              <span className="block text-[11px] text-ink-muted">
                Target {kcalMin.toLocaleString()}–{kcalMax.toLocaleString()}
              </span>
            </div>
            <div className="cobalt-panel rounded-md p-3">
              <span className="block text-[11px] text-ink-muted">Average steps</span>
              <span className="font-display text-xl font-extrabold tabular-nums text-primary">
                {data?.avg.avgSteps.toLocaleString()}
              </span>
              <span className="block text-[11px] text-ink-muted">
                Goal {(data?.goal?.stepsTarget ?? 10000).toLocaleString()}/day
              </span>
            </div>
          </Card>

          <Card className="flex flex-col gap-2">
            <h2 className="font-display text-sm font-bold text-ink">Calorie trend</h2>
            <BarChart
              targetMin={kcalMin}
              targetMax={kcalMax}
              bars={rollups.slice(-14).map((r) => ({
                label: r.localDate.slice(5),
                value: r.totalKcal,
                tone: r.totalKcal < kcalMin ? 'under' : r.totalKcal > kcalMax ? 'over' : 'ok',
                isToday: r.localDate === todayIso,
              }))}
            />
          </Card>

          <Card className="flex flex-col gap-2">
            <h2 className="font-display text-sm font-bold text-ink">Takeaways</h2>
            {takeaways.map((line, idx) => (
              <p key={idx} className="cobalt-panel rounded-md p-3 text-xs leading-relaxed text-ink">
                {line}
              </p>
            ))}
            <p className="text-[11px] text-ink-muted">
              Insights are informational summaries and not medical advice.
            </p>
          </Card>
        </div>
      )}
    </PageShell>
  );
}
