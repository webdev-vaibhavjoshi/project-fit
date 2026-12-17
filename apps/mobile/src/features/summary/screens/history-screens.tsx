/**
 * @file 4.7 Calendar History, 4.8 Day Detail, and 4.9 Streak & Milestones screens.
 */
import { Award, Calendar, CheckCircle2, Flame } from 'lucide-react';
import { useMemo, type ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { HeaderBar, PageShell } from '../../../components/layout';
import { Badge, Card, EmptyState, ListRow, ProgressBar } from '../../../components/ui';
import { useMealsForDate } from '../../meals';
import { shiftIsoDate, useDashboardData } from '../hooks/use-summary';

/**
 * 4.7 Unlimited calendar & chronological history view across all logged days.
 */
export function CalendarHistoryScreen(): ReactElement {
  const navigate = useNavigate();
  const todayIso = new Date().toISOString().slice(0, 10);
  const { data } = useDashboardData(shiftIsoDate(todayIso, -365), todayIso);
  const rollups = useMemo(() => data?.allRollups ?? [], [data?.allRollups]);

  const loggedSet = useMemo(() => new Set(rollups.map((r) => r.localDate)), [rollups]);
  const last28 = useMemo(() => {
    const out: string[] = [];
    for (let i = 27; i >= 0; i--) out.push(shiftIsoDate(todayIso, -i));
    return out;
  }, [todayIso]);

  return (
    <PageShell>
      <HeaderBar
        title="History"
        subtitle={`${rollups.length} total days tracked`}
        onBack={() => navigate('/today')}
      />

      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-3">
          <h2 className="font-display text-sm font-bold text-ink">Last 4 weeks</h2>
          <div className="grid grid-cols-7 gap-2 text-center">
            {last28.map((dateStr) => {
              const hasLog = loggedSet.has(dateStr);
              return (
                <button
                  key={dateStr}
                  type="button"
                  aria-label={`Open ${dateStr}`}
                  onClick={() => navigate(`/history/${dateStr}`)}
                  className={
                    hasLog
                      ? 'cobalt-tab-active flex h-11 items-center justify-center rounded-full text-xs font-bold tabular-nums'
                      : 'cobalt-panel flex h-11 items-center justify-center rounded-full text-xs font-medium tabular-nums text-ink-muted'
                  }
                >
                  {Number(dateStr.slice(8))}
                </button>
              );
            })}
          </div>
        </Card>

        {rollups.length === 0 ? (
          <EmptyState
            icon={<Calendar className="h-5 w-5" aria-hidden="true" />}
            title="No history yet"
            description="Every date you log appears here with unlimited retention."
          />
        ) : (
          <div className="flex flex-col gap-2">
            {rollups.map((r) => (
              <ListRow
                key={r.localDate}
                title={r.localDate}
                subtitle={`${r.mealsCount} meals · ${r.steps.toLocaleString()} steps · ${Math.round(r.waterMl)} ml`}
                trailing={<Badge tone="primary">{r.totalKcal.toLocaleString()} kcal</Badge>}
                onPress={() => navigate(`/history/${r.localDate}`)}
              />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

/**
 * 4.8 Detailed inspection for any single historical date `/history/:date`.
 */
export function DayDetailScreen(): ReactElement {
  const navigate = useNavigate();
  const { date } = useParams<{ date: string }>();
  const targetDate = date ?? new Date().toISOString().slice(0, 10);

  const { data } = useDashboardData(targetDate, targetDate);
  const { data: meals = [] } = useMealsForDate(targetDate);
  const rollup = data?.rangeRollups[0];

  return (
    <PageShell>
      <HeaderBar
        title={targetDate}
        subtitle="Daily nutrition & body log breakdown"
        onBack={() => navigate(-1)}
      />

      <div className="flex flex-col gap-3.5">
        <Card className="grid grid-cols-2 gap-3 text-center">
          <div className="cobalt-panel rounded-md p-3">
            <span className="block text-[11px] text-ink-muted">Calories</span>
            <span className="font-display text-xl font-bold text-ink">
              {(rollup?.totalKcal ?? 0).toLocaleString()} kcal
            </span>
          </div>
          <div className="cobalt-panel rounded-md p-3">
            <span className="block text-[11px] text-ink-muted">Water / Steps</span>
            <span className="font-display text-sm font-bold text-ink">
              {((rollup?.waterMl ?? 0) / 1000).toFixed(2)} L ·{' '}
              {(rollup?.steps ?? 0).toLocaleString()}
            </span>
          </div>
        </Card>

        <Card className="flex flex-col gap-2">
          <h2 className="font-display text-sm font-bold text-ink">Meals logged ({meals.length})</h2>
          {meals.length === 0 ? (
            <p className="text-xs text-ink-muted">No meals recorded for {targetDate}.</p>
          ) : (
            meals.map((m) => (
              <ListRow
                key={m.id}
                title={m.title}
                subtitle={`${m.slot} · P ${Math.round(m.totalProteinG)}g · C ${Math.round(m.totalCarbsG)}g · F ${Math.round(m.totalFatG)}g`}
                trailing={<Badge tone="primary">{m.totalKcal} kcal</Badge>}
              />
            ))
          )}
        </Card>
      </div>
    </PageShell>
  );
}

/**
 * 4.9 Streaks & Achievements screen celebrating consistency milestones.
 */
export function StreakMilestonesScreen(): ReactElement {
  const navigate = useNavigate();
  const todayIso = new Date().toISOString().slice(0, 10);
  const { data } = useDashboardData(shiftIsoDate(todayIso, -365), todayIso);
  const streak = data?.streak ?? { currentStreak: 0, bestStreak: 0, totalDays: 0 };

  const badges = [
    { key: 'first_day', label: 'First Day Logged', target: 1, val: streak.totalDays },
    { key: 'week_streak', label: '7-Day Consistency Streak', target: 7, val: streak.bestStreak },
    { key: 'month_logged', label: '30 Days Tracked', target: 30, val: streak.totalDays },
    { key: 'fifty_days', label: '50+ Day Pro Club', target: 50, val: streak.totalDays },
  ];

  return (
    <PageShell>
      <HeaderBar title="Streaks & Milestones" onBack={() => navigate('/today')} />
      <div className="flex flex-col gap-3.5">
        <Card className="flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-ink-muted">Current streak</span>
            <p className="font-display text-3xl font-extrabold tabular-nums text-primary">
              {streak.currentStreak} days
            </p>
            <span className="text-xs text-ink-muted">
              Best: {streak.bestStreak}d · Total: {streak.totalDays}d
            </span>
          </div>
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-fat/15 text-fat">
            <Flame className="h-7 w-7" aria-hidden="true" />
          </div>
        </Card>

        {badges.map((b) => {
          const unlocked = b.val >= b.target;
          return (
            <Card key={b.key} padding="sm" className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {unlocked ? (
                    <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                  ) : (
                    <Award className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  )}
                  <span className="text-sm font-bold text-ink">{b.label}</span>
                </div>
                <Badge tone={unlocked ? 'success' : 'neutral'}>
                  {Math.min(b.val, b.target)} / {b.target}
                </Badge>
              </div>
              <ProgressBar
                value={b.val}
                max={b.target}
                tone={unlocked ? 'success' : 'primary'}
                ariaLabel={b.label}
              />
            </Card>
          );
        })}
      </div>
    </PageShell>
  );
}
