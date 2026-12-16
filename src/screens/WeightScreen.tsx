import type { DailyCheckin, NutritionTargets } from '../types/nutrition';
import { formatDayNumber, formatShortDay } from '../utils/targets';

interface WeightScreenProps {
  checkins: DailyCheckin[];
  targets: NutritionTargets;
  latestWeightKg: number;
  onEditWeight: (date?: string) => void;
}

export function WeightScreen({
  checkins,
  targets,
  latestWeightKg,
  onEditWeight,
}: WeightScreenProps) {
  const weightRows = [...checkins]
    .filter((c): c is DailyCheckin & { weightKg: number } => typeof c.weightKg === 'number')
    .sort((a, b) => b.date.localeCompare(a.date));

  const asc7 = [...weightRows].slice(0, 7).reverse();
  const sevenDayChange =
    asc7.length > 1 ? asc7[asc7.length - 1].weightKg - asc7[0].weightKg : 0;

  const remainingKg = Math.max(0, latestWeightKg - targets.targetWeightKg);
  const firstRecordedWt = weightRows[weightRows.length - 1]?.weightKg ?? latestWeightKg;
  const totalSpan = Math.max(1, firstRecordedWt - targets.targetWeightKg);
  const progressPct = Math.max(
    4,
    Math.min(100, ((firstRecordedWt - latestWeightKg) / totalSpan) * 100),
  );

  const minW = asc7.length ? Math.min(...asc7.map((d) => d.weightKg)) : latestWeightKg;
  const maxW = asc7.length ? Math.max(...asc7.map((d) => d.weightKg)) : latestWeightKg;
  const spanW = Math.max(0.2, maxW - minW);
  const pts = asc7.map((d, i) => {
    const x = asc7.length === 1 ? 155 : 6 + (i / (asc7.length - 1)) * 298;
    const y = asc7.length === 1 ? 44 : 22 + ((maxW - d.weightKg) / spanW) * 42;
    return { x, y, d };
  });
  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    pts.length > 1
      ? `${linePath} L${pts[pts.length - 1].x.toFixed(1)} 70 L${pts[0].x.toFixed(1)} 70 Z`
      : '';

  return (
    <div className="screen-animate">
      <header className="screen-header">
        <div>
          <h1 className="num screen-title">Weight</h1>
          <div className="screen-subtitle">Body weight &amp; water log &middot; unlimited days</div>
        </div>
      </header>

      <main className="screen-main">
        {/* Hero Weight Card */}
        <section className="glass card card-animate" aria-label="Current weight progress">
          <div className="weight-top">
            <div>
              <div className="card-kicker">Latest weight</div>
              <div className="weight-val-row">
                <span className="num weight-val">{latestWeightKg.toFixed(2)}</span>
                <span className="weight-unit">kg</span>
              </div>
              <div className="weight-sub">
                {remainingKg.toFixed(2)} kg to your {targets.targetWeightKg.toFixed(1)} kg goal
              </div>
            </div>
            <span className={`chip chip-lg ${sevenDayChange <= 0 ? 'chip-ok' : 'chip-under'}`}>
              {asc7.length > 1
                ? `${sevenDayChange <= 0 ? '\u2212' : '+'}${Math.abs(sevenDayChange).toFixed(2)} kg`
                : 'Baseline'}
            </span>
          </div>

          <div style={{ marginTop: 8 }}>
            <svg viewBox="0 0 310 84" width="100%" role="img" aria-label="Weight history trend" style={{ display: 'block' }}>
              <defs>
                <linearGradient id="wtScreenFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" style={{ stopColor: 'var(--accent-to)', stopOpacity: 0.24 }} />
                  <stop offset="1" style={{ stopColor: 'var(--accent-to)', stopOpacity: 0 }} />
                </linearGradient>
              </defs>
              {areaPath && <path d={areaPath} fill="url(#wtScreenFill)" />}
              {pts.length > 1 && (
                <path
                  className="spark-draw"
                  d={linePath}
                  fill="none"
                  style={{ stroke: 'var(--accent-solid)' }}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {pts.map((p, idx) => (
                <g key={p.d.date}>
                  <circle
                    cx={p.x.toFixed(1)}
                    cy={p.y.toFixed(1)}
                    r={idx === pts.length - 1 ? 4.5 : 3.5}
                    style={{
                      fill: idx === pts.length - 1 ? 'var(--accent-solid)' : 'var(--white)',
                      stroke: idx === pts.length - 1 ? 'var(--white)' : 'var(--accent-solid)',
                    }}
                    strokeWidth="2"
                  />
                  <text
                    x={p.x.toFixed(1)}
                    y="80"
                    fontSize="11"
                    fontWeight={idx === pts.length - 1 ? 600 : 400}
                    style={{ fill: idx === pts.length - 1 ? 'var(--ink)' : 'var(--ink-muted)' }}
                    textAnchor="middle"
                    fontFamily="var(--font-body)"
                  >
                    {formatDayNumber(p.d.date)}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </section>

        {/* Two tiles */}
        <div className="two-tiles">
          <section className="glass tile card-animate" aria-label="Remaining to goal">
            <div className="card-kicker">To goal</div>
            <div className="num tile-val">{remainingKg.toFixed(2)} kg</div>
            <div className="tile-sub">Target {targets.targetWeightKg.toFixed(1)} kg</div>
            <div className="bar-track" style={{ marginTop: 10 }}>
              <div className="bar-fill fill-accent" style={{ width: `${progressPct.toFixed(0)}%` }} />
            </div>
          </section>

          <section className="tile-dark card-animate" aria-label="Target loss pace">
            <div className="card-kicker">Auto goal pace</div>
            <div className="num tile-val">
              {targets.weeklyLossMinKg.toFixed(2)}&ndash;{targets.weeklyLossMaxKg.toFixed(2)}
            </div>
            <div className="tile-sub">kg / week (0.5&ndash;1.0%)</div>
          </section>
        </div>

        {/* Weight History Table */}
        <section className="glass table-card card-animate" aria-label="Weight history">
          <div className="card-head-row table-head-pad">
            <h2 className="card-heading">Weight log</h2>
            <span className="chip chip-lg chip-neutral">
              {weightRows.length} {weightRows.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>
          <table className="glass-table">
            <thead>
              <tr>
                <th scope="col" style={{ width: '34%', textAlign: 'left' }}>Date &amp; notes</th>
                <th scope="col" style={{ width: '22%', textAlign: 'right' }}>Wt (kg)</th>
                <th scope="col" style={{ width: '20%', textAlign: 'right' }}>Water</th>
                <th scope="col" style={{ width: '24%', textAlign: 'center' }}>To goal</th>
              </tr>
            </thead>
            <tbody>
              {weightRows.map((c, idx) => {
                const rem = c.weightKg - targets.targetWeightKg;
                return (
                  <tr
                    key={c.date}
                    className={idx === 0 ? 'is-today' : undefined}
                    onClick={() => onEditWeight(c.date)}
                    style={{ cursor: 'pointer' }}
                  >
                    <th scope="row" style={{ textAlign: 'left', fontWeight: 400 }}>
                      <div className="date-main">{formatShortDay(c.date)}</div>
                      <div className="date-sub">{c.notes || '\u2014'}</div>
                    </th>
                    <td className="td-right td-strong">{c.weightKg.toFixed(2)}</td>
                    <td className="td-right">{c.waterL != null ? `${c.waterL.toFixed(1)}L` : '\u2014'}</td>
                    <td className="td-center">
                      <span className={`chip ${rem <= 0 ? 'chip-ok' : 'chip-neutral'}`}>
                        {rem <= 0 ? 'At goal' : `+${rem.toFixed(1)} kg`}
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
