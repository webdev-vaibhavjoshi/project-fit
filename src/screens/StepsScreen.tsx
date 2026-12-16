import type { DailyCheckin, NutritionTargets } from '../types/nutrition';
import { formatDayNumber, formatShortDay } from '../utils/targets';

interface StepsScreenProps {
  checkins: DailyCheckin[];
  targets: NutritionTargets;
  latestWeightKg: number;
  onEditSteps: (date?: string) => void;
}

export function StepsScreen({
  checkins,
  targets,
  latestWeightKg,
  onEditSteps,
}: StepsScreenProps) {
  const stepRows = [...checkins]
    .filter((c): c is DailyCheckin & { dailySteps: number } => typeof c.dailySteps === 'number')
    .sort((a, b) => b.date.localeCompare(a.date));

  const latest = stepRows[0];
  const latestSteps = latest?.dailySteps ?? 0;
  const pct = Math.round((latestSteps / Math.max(1, targets.targetSteps)) * 100);
  const clampedPct = Math.min(100, Math.max(0, pct));
  const remaining = Math.max(0, targets.targetSteps - latestSteps);

  // Derived movement metrics based on current weight & stride
  const distanceKm = Number((latestSteps * 0.00076).toFixed(2));
  const activeMinutes = Math.round(latestSteps / 100);
  const activeCalories = Math.round(latestSteps * 0.04 * (latestWeightKg / 70));
  const restingCalories = Math.round(22 * latestWeightKg);
  const totalBurnedCalories = restingCalories + activeCalories;

  const asc7 = [...stepRows].slice(0, 7).reverse();
  const avg7 = asc7.length
    ? Math.round(asc7.reduce((s, d) => s + d.dailySteps, 0) / asc7.length)
    : 0;
  const maxStepsScale = Math.max(targets.targetSteps + 2000, ...asc7.map((d) => d.dailySteps), 12000);
  const baseY = 128;
  const topY = 12;
  const yFor = (v: number) => baseY - (v / maxStepsScale) * (baseY - topY);

  return (
    <div className="screen-animate">
      <header className="screen-header">
        <div>
          <h1 className="num screen-title">Steps</h1>
          <div className="screen-subtitle">Distance, active burn &amp; NEAT</div>
        </div>
      </header>

      <main className="screen-main">
        {/* Progress Hero Card */}
        <section className="glass card card-animate" aria-label="Today's steps progress">
          <div className="card-kicker">
            {latest ? formatShortDay(latest.date) : 'Today'} &middot; daily goal
          </div>
          <div className="steps-hero-row">
            <div>
              <span className="num steps-big">{latestSteps.toLocaleString()}</span>
              <span className="weight-unit" style={{ marginLeft: 6 }}>
                / {targets.targetSteps.toLocaleString()} steps
              </span>
            </div>
            <span className={`chip chip-lg ${pct >= 100 ? 'chip-ok' : 'chip-under'}`}>
              {pct}%
            </span>
          </div>

          <div className="steps-bar-lg">
            <div className="bar-fill fill-accent" style={{ width: `${clampedPct}%` }} />
          </div>

          <div className="card-divider-footer">
            {remaining > 0
              ? `${remaining.toLocaleString()} steps left to hit today's goal`
              : 'Daily step goal completed!'}
          </div>
        </section>

        {/* Distance, Active Calories, Total Burned, Active Time */}
        <div className="two-tiles">
          <section className="glass tile card-animate" aria-label="Distance walked">
            <div className="card-kicker">Distance</div>
            <div className="num tile-val">{distanceKm.toFixed(2)} km</div>
            <div className="tile-sub">~0.76m stride est.</div>
          </section>

          <section className="glass tile card-animate" aria-label="Active calories burned">
            <div className="card-kicker">Active burn</div>
            <div className="num tile-val">{activeCalories.toLocaleString()} kcal</div>
            <div className="tile-sub">from {latestSteps.toLocaleString()} steps</div>
          </section>

          <section className="tile-dark card-animate" aria-label="Total burned calories">
            <div className="card-kicker">Total burned</div>
            <div className="num tile-val">{totalBurnedCalories.toLocaleString()}</div>
            <div className="tile-sub">kcal (rest + active)</div>
          </section>

          <section className="glass tile card-animate" aria-label="Active walking time">
            <div className="card-kicker">Active time</div>
            <div className="num tile-val">{activeMinutes} min</div>
            <div className="tile-sub">7-day avg: {avg7.toLocaleString()} steps</div>
          </section>
        </div>

        {/* 7-Day Steps Bar Chart */}
        <section className="glass card card-animate" aria-label="Recent daily steps chart">
          <h2 className="card-heading">Daily steps</h2>
          <div className="weight-sub">
            Target {targets.targetSteps.toLocaleString()} steps/day
          </div>
          <div style={{ marginTop: 12 }}>
            <svg viewBox="0 0 310 150" width="100%" role="img" aria-label="Daily steps chart" style={{ display: 'block' }}>
              <line
                x1="34"
                x2="310"
                y1={yFor(targets.targetSteps).toFixed(1)}
                y2={yFor(targets.targetSteps).toFixed(1)}
                style={{ stroke: 'var(--ok)' }}
                strokeDasharray="4,3"
                strokeWidth="1.4"
              />
              <line x1="34" x2="310" y1={baseY} y2={baseY} style={{ stroke: 'var(--axis-line)' }} strokeWidth="1" />
              <g fontSize="10" style={{ fill: 'var(--ink-muted)' }} fontFamily="var(--font-body)">
                <text x="0" y={(yFor(targets.targetSteps) + 3).toFixed(1)}>
                  {(targets.targetSteps / 1000).toFixed(1)}k
                </text>
                <text x="0" y="131">0</text>
              </g>
              {asc7.map((d, i) => {
                const slotW = 276 / Math.max(1, asc7.length);
                const barW = 22;
                const xLeft = asc7.length === 1 ? 159 : 34 + i * slotW + (slotW - barW) / 2;
                const yTop = Math.min(baseY - 4, yFor(d.dailySteps));
                const hit = d.dailySteps >= targets.targetSteps;
                return (
                  <g key={d.date}>
                    <path
                      className="bar-grow"
                      d={`M${xLeft.toFixed(1)} ${baseY} V${(yTop + 4).toFixed(1)} a4 4 0 0 1 4 -4 h${barW - 8} a4 4 0 0 1 4 4 V${baseY} Z`}
                      style={{ fill: hit ? 'var(--ok)' : 'var(--under)' }}
                    >
                      <title>{`${formatShortDay(d.date)}: ${d.dailySteps.toLocaleString()} steps`}</title>
                    </path>
                    <text
                      x={(xLeft + barW / 2).toFixed(1)}
                      y="144"
                      fontSize="11"
                      fontWeight={i === asc7.length - 1 ? 600 : 400}
                      style={{ fill: i === asc7.length - 1 ? 'var(--ink)' : 'var(--ink-muted)' }}
                      textAnchor="middle"
                      fontFamily="var(--font-body)"
                    >
                      {formatDayNumber(d.date)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Steps History Table */}
        <section className="glass table-card card-animate" aria-label="Steps history">
          <div className="card-head-row table-head-pad">
            <h2 className="card-heading">Steps log</h2>
            <span className="chip chip-lg chip-neutral">
              {stepRows.length} {stepRows.length === 1 ? 'day' : 'days'}
            </span>
          </div>
          <table className="glass-table">
            <thead>
              <tr>
                <th scope="col" style={{ width: '34%', textAlign: 'left' }}>Date &amp; notes</th>
                <th scope="col" style={{ width: '24%', textAlign: 'right' }}>Steps</th>
                <th scope="col" style={{ width: '18%', textAlign: 'right' }}>km</th>
                <th scope="col" style={{ width: '24%', textAlign: 'center' }}>Active</th>
              </tr>
            </thead>
            <tbody>
              {stepRows.map((c, idx) => {
                const km = (c.dailySteps * 0.00076).toFixed(1);
                const kcal = Math.round(c.dailySteps * 0.04 * (latestWeightKg / 70));
                const hit = c.dailySteps >= targets.targetSteps;
                return (
                  <tr
                    key={c.date}
                    className={idx === 0 ? 'is-today' : undefined}
                    onClick={() => onEditSteps(c.date)}
                    style={{ cursor: 'pointer' }}
                  >
                    <th scope="row" style={{ textAlign: 'left', fontWeight: 400 }}>
                      <div className="date-main">{formatShortDay(c.date)}</div>
                      <div className="date-sub">{c.notes || '\u2014'}</div>
                    </th>
                    <td className="td-right td-strong">{c.dailySteps.toLocaleString()}</td>
                    <td className="td-right">{km}</td>
                    <td className="td-center">
                      <span className={`chip ${hit ? 'chip-ok' : 'chip-under'}`}>
                        {kcal} kcal
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}
