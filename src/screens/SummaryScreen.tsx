import { useMemo, useState } from 'react';
import { Drawer } from '@mui/material';
import type {
  AddModalTab,
  DailySummaryRow,
  NutritionTargets,
  SummaryCardConfig,
  SummaryCardId,
  SummaryCardSize,
} from '../types/nutrition';
import {
  computePeriodAverages,
  formatDayNumber,
  formatFullDate,
  formatShortDay,
  getCalorieStatus,
} from '../utils/targets';
import { DEFAULT_SUMMARY_LAYOUT } from '../db/storage';

interface SummaryScreenProps {
  rollups: DailySummaryRow[];
  targets: NutritionTargets;
  latestWeightKg: number;
  layout: SummaryCardConfig[];
  onChangeLayout: (next: SummaryCardConfig[]) => Promise<void>;
  onOpenAdd: (tab: AddModalTab) => void;
}

type DatePreset = '7d' | '30d' | 'all' | 'custom';

function fmtDelta(n: number): string {
  return n < 0 ? `\u2212${Math.abs(n).toLocaleString()}` : `+${n.toLocaleString()}`;
}

export function SummaryScreen({
  rollups,
  targets,
  latestWeightKg,
  layout,
  onChangeLayout,
  onOpenAdd,
}: SummaryScreenProps) {
  const [filterOpen, setFilterOpen] = useState(false);
  const [customizeMode, setCustomizeMode] = useState(false);
  const [preset, setPreset] = useState<DatePreset>('7d');

  const minAvailDate = rollups[0]?.date ?? '';
  const maxAvailDate = rollups[rollups.length - 1]?.date ?? '';
  const [customFrom, setCustomFrom] = useState(minAvailDate);
  const [customTo, setCustomTo] = useState(maxAvailDate);

  const filteredRollups = useMemo(() => {
    if (preset === '7d') return rollups.slice(-7);
    if (preset === '30d') return rollups.slice(-30);
    if (preset === 'custom' && customFrom && customTo) {
      const from = customFrom <= customTo ? customFrom : customTo;
      const to = customFrom <= customTo ? customTo : customFrom;
      return rollups.filter((r) => r.date >= from && r.date <= to);
    }
    return rollups;
  }, [rollups, preset, customFrom, customTo]);

  const periodAverages = useMemo(() => computePeriodAverages(filteredRollups), [filteredRollups]);

  const activeDay = filteredRollups[filteredRollups.length - 1] ?? rollups[rollups.length - 1];
  const totalDays = rollups.length;
  const chartDays = filteredRollups.slice(-7);

  const weightDays = useMemo(
    () =>
      filteredRollups
        .filter((d): d is DailySummaryRow & { weightKg: number } => typeof d.weightKg === 'number')
        .slice(-14),
    [filteredRollups],
  );

  const todayKcal = activeDay?.calories ?? 0;
  const todayMeals = activeDay?.mealsCount ?? 0;
  const todayP = activeDay?.protein ?? 0;
  const todayC = activeDay?.carbs ?? 0;
  const todayF = activeDay?.fat ?? 0;
  const todayW = activeDay?.waterL ?? 0;
  const todaySteps = activeDay?.steps ?? 0;

  const pct = Math.max(0, Math.min(1, todayKcal / Math.max(1, targets.kcalMin)));
  const circ = 326.7;
  const todayStatus = getCalorieStatus(todayKcal, targets.kcalMin, targets.kcalMax);

  const firstWt = weightDays[0]?.weightKg ?? latestWeightKg;
  const lastWt = weightDays[weightDays.length - 1]?.weightKg ?? latestWeightKg;
  const weekDrop = firstWt - lastWt;

  const minW = weightDays.length ? Math.min(...weightDays.map((d) => d.weightKg)) : latestWeightKg;
  const maxW = weightDays.length ? Math.max(...weightDays.map((d) => d.weightKg)) : latestWeightKg;
  const spanW = Math.max(0.2, maxW - minW);

  const sparkPts = weightDays.map((d, i) => {
    const x = weightDays.length === 1 ? 155 : 6 + (i / (weightDays.length - 1)) * 298;
    const y = weightDays.length === 1 ? 44 : 22 + ((maxW - d.weightKg) / spanW) * 42;
    return { x, y, d };
  });
  const linePath = sparkPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    sparkPts.length > 1
      ? `${linePath} L${sparkPts[sparkPts.length - 1].x.toFixed(1)} 70 L${sparkPts[0].x.toFixed(1)} 70 Z`
      : '';

  const baseY = 128;
  const topY = 8;
  const maxScale = Math.max(3000, targets.kcalMax + 400, ...chartDays.map((d) => d.calories + 200));
  const yFor = (v: number) => baseY - (v / maxScale) * (baseY - topY);
  const bandTop = yFor(targets.kcalMax);
  const bandH = Math.max(2, yFor(targets.kcalMin) - bandTop);
  const maxDayKcal = chartDays.length ? Math.max(...chartDays.map((x) => x.calories)) : 0;
  const minDayKcal = chartDays.length ? Math.min(...chartDays.map((x) => x.calories)) : 0;
  const stepsToGo = Math.max(0, targets.targetSteps - todaySteps);

  const macroRows = [
    { label: 'Protein', val: todayP, target: targets.proteinGoal, unit: 'g' },
    { label: 'Carbs', val: todayC, target: targets.carbsGoal, unit: 'g' },
    { label: 'Fat', val: todayF, target: targets.fatGoal, unit: 'g' },
  ];

  const avgCells = [
    {
      label: 'Calories',
      val: periodAverages.calories.toLocaleString(),
      unit: '',
      target: `of ${targets.kcalMin.toLocaleString()}\u2013${targets.kcalMax.toLocaleString()}`,
    },
    { label: 'Protein', val: String(periodAverages.protein), unit: ' g', target: `of ${targets.proteinGoal} g` },
    { label: 'Carbs', val: String(periodAverages.carbs), unit: ' g', target: `of ${targets.carbsGoal} g` },
    { label: 'Fat', val: String(periodAverages.fat), unit: ' g', target: `of ${targets.fatGoal} g` },
    { label: 'Steps', val: periodAverages.steps.toLocaleString(), unit: '', target: `of ${targets.targetSteps.toLocaleString()}` },
    { label: 'Water', val: periodAverages.waterL.toFixed(1), unit: ' L', target: `of ${targets.waterGoalL} L` },
  ];

  const rangeBadgeText =
    preset === '7d'
      ? `Last ${Math.min(7, totalDays)} of ${totalDays} days`
      : preset === '30d'
        ? `Last ${Math.min(30, totalDays)} of ${totalDays} days`
        : preset === 'custom' && customFrom && customTo
          ? `${formatShortDay(customFrom)} \u2013 ${formatShortDay(customTo)}`
          : `All ${totalDays} days`;

  function openFilterSheet() {
    if (!customFrom && minAvailDate) setCustomFrom(minAvailDate);
    if (!customTo && maxAvailDate) setCustomTo(maxAvailDate);
    setFilterOpen(true);
  }

  function moveCard(id: SummaryCardId, dir: -1 | 1) {
    const idx = layout.findIndex((c) => c.id === id);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= layout.length) return;
    const copy = [...layout];
    const [item] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, item);
    void onChangeLayout(copy);
  }

  function setCardSize(id: SummaryCardId, size: SummaryCardSize) {
    void onChangeLayout(layout.map((c) => (c.id === id ? { ...c, size } : c)));
  }

  function toggleCollapse(id: SummaryCardId) {
    void onChangeLayout(layout.map((c) => (c.id === id ? { ...c, collapsed: !c.collapsed } : c)));
  }

  function toggleVisibility(id: SummaryCardId) {
    void onChangeLayout(layout.map((c) => (c.id === id ? { ...c, visible: !c.visible } : c)));
  }

  function renderCardControls(cfg: SummaryCardConfig) {
    return (
      <>
        {customizeMode && (
          <div className="edit-bar">
            <span className="muted-note" style={{ fontWeight: 600 }}>{cfg.label}</span>
            <div className="edit-bar-btns">
              <button type="button" className="mini-ctrl-btn" aria-label={`Move ${cfg.label} up`} onClick={() => moveCard(cfg.id, -1)}>
                &uarr;
              </button>
              <button type="button" className="mini-ctrl-btn" aria-label={`Move ${cfg.label} down`} onClick={() => moveCard(cfg.id, 1)}>
                &darr;
              </button>
              {(['compact', 'normal', 'large'] as SummaryCardSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`mini-ctrl-btn ${cfg.size === sz ? 'is-active' : ''}`}
                  onClick={() => setCardSize(cfg.id, sz)}
                >
                  {sz === 'compact' ? 'S' : sz === 'normal' ? 'M' : 'L'}
                </button>
              ))}
              <button type="button" className="mini-ctrl-btn" onClick={() => toggleVisibility(cfg.id)}>
                Hide
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  function collapseChevron(cfg: SummaryCardConfig) {
    return (
      <button
        type="button"
        className="collapse-btn interactive-press"
        aria-expanded={!cfg.collapsed}
        aria-label={`${cfg.collapsed ? 'Expand' : 'Collapse'} ${cfg.label}`}
        onClick={() => toggleCollapse(cfg.id)}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
    );
  }

  const hiddenCards = layout.filter((c) => !c.visible);

  return (
    <div className="screen-animate">
      {/* Header */}
      <header className="screen-header">
        <div>
          <h1 className="num screen-title">Summary</h1>
          <div className="screen-subtitle">
            {activeDay ? formatFullDate(activeDay.date) : 'No entries'} &middot; {totalDays}{' '}
            {totalDays === 1 ? 'day' : 'days'} logged
          </div>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className={`icon-circle-btn ${customizeMode ? 'is-active' : ''}`}
            aria-label="Customize dashboard layout"
            onClick={() => setCustomizeMode((v) => !v)}
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <path d="M14 17.5h7M17.5 14v7" />
            </svg>
          </button>
          <button
            type="button"
            className={`icon-circle-btn ${preset !== '7d' ? 'is-active' : ''}`}
            aria-label="Date range filters"
            onClick={openFilterSheet}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
              <circle cx="15" cy="7" r="2" />
              <circle cx="9" cy="17" r="2" />
            </svg>
          </button>
        </div>
      </header>

      <main className="screen-main">
        {/* Customize Bar for Hidden Cards & Reset */}
        {customizeMode && (
          <section className="glass card-compact card-animate" aria-label="Customize Summary cards">
            <div className="card-head-row">
              <span className="card-heading" style={{ fontSize: 13.5 }}>Customize cards (reorder, S/M/L, show/hide)</span>
              <button
                type="button"
                className="mini-ctrl-btn"
                onClick={() => void onChangeLayout(DEFAULT_SUMMARY_LAYOUT)}
              >
                Reset
              </button>
            </div>
            {hiddenCards.length > 0 && (
              <div className="scroll-strip" style={{ marginTop: 10 }}>
                {hiddenCards.map((hc) => (
                  <button
                    key={hc.id}
                    type="button"
                    className="mini-ctrl-btn"
                    onClick={() => toggleVisibility(hc.id)}
                  >
                    + Show {hc.label}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Dynamic Reorderable / Resizable / Collapsible Cards */}
        {layout
          .filter((c) => c.visible)
          .map((cfg) => {
            const sizeCls =
              cfg.size === 'compact' ? 'size-compact' : cfg.size === 'large' ? 'size-large' : '';
            const ringDim = cfg.size === 'compact' ? 104 : cfg.size === 'large' ? 136 : 124;

            if (cfg.id === 'nutrition') {
              return (
                <section key={cfg.id} className={`glass card card-animate ${sizeCls}`} aria-label="Today's nutrition">
                  {renderCardControls(cfg)}
                  <div className="card-head-row">
                    <div className="card-kicker">
                      {preset === 'custom' && activeDay ? formatShortDay(activeDay.date) : 'Today'} &middot; {todayMeals}{' '}
                      {todayMeals === 1 ? 'meal' : 'meals'}
                    </div>
                    {collapseChevron(cfg)}
                  </div>
                  {!cfg.collapsed && (
                    <div className="card-body-collapse">
                      <div className="hero-row" style={{ marginTop: 8 }}>
                        <div className="ring-box" style={{ width: ringDim, height: ringDim }}>
                          <svg width={ringDim} height={ringDim} viewBox="0 0 124 124" aria-hidden="true" style={{ display: 'block' }}>
                            <defs>
                              <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0" style={{ stopColor: 'var(--accent-from)' }} />
                                <stop offset="1" style={{ stopColor: 'var(--accent-to)' }} />
                              </linearGradient>
                            </defs>
                            <circle cx="62" cy="62" r="52" fill="none" style={{ stroke: 'var(--track)' }} strokeWidth="10" />
                            <circle
                              className="ring-arc-anim"
                              cx="62"
                              cy="62"
                              r="52"
                              fill="none"
                              stroke="url(#ringGrad)"
                              strokeWidth="10"
                              strokeLinecap="round"
                              strokeDasharray={`${(pct * circ).toFixed(1)} ${circ}`}
                              transform="rotate(-90 62 62)"
                            />
                          </svg>
                          <div className="ring-center">
                            <span className="num ring-kcal" style={{ fontSize: cfg.size === 'compact' ? 24 : 30 }}>
                              {todayKcal.toLocaleString()}
                            </span>
                            <span className="ring-of">of {targets.kcalMin.toLocaleString()} kcal</span>
                          </div>
                        </div>
                        <div className="macro-col">
                          {macroRows.map((m) => {
                            const w = Math.min(100, (m.val / Math.max(0.1, m.target)) * 100).toFixed(1);
                            return (
                              <div key={m.label}>
                                <div className="macro-head">
                                  <span className="macro-label">{m.label}</span>
                                  <span className="macro-val">
                                    {m.val}
                                    <span className="macro-target"> / {m.target} {m.unit}</span>
                                  </span>
                                </div>
                                <div className="bar-track">
                                  <div className="bar-fill fill-accent" style={{ width: `${w}%` }} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      <div className="hero-footer">
                        <span
                          className={`chip chip-lg ${
                            todayStatus.kind === 'ok'
                              ? 'chip-ok'
                              : todayStatus.kind === 'under'
                                ? 'chip-under'
                                : 'chip-over'
                          }`}
                        >
                          {todayStatus.kind === 'under'
                            ? `${Math.abs(todayStatus.delta).toLocaleString()} kcal left`
                            : todayStatus.kind === 'over'
                              ? `${todayStatus.delta.toLocaleString()} kcal over`
                              : 'On target'}
                        </span>
                        <span className="muted-note">
                          Target range {targets.kcalMin.toLocaleString()}&ndash;{targets.kcalMax.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  )}
                </section>
              );
            }

            if (cfg.id === 'water') {
              const waterPct = Math.min(100, Math.round((todayW / Math.max(0.1, targets.waterGoalL)) * 100));
              return (
                <section key={cfg.id} className={`glass card card-animate ${sizeCls}`} aria-label="Hydration">
                  {renderCardControls(cfg)}
                  <div className="card-head-row">
                    <div>
                      <div className="card-kicker">Hydration</div>
                      {cfg.collapsed && (
                        <div className="num" style={{ fontSize: 18, marginTop: 2 }}>
                          {todayW.toFixed(1)} / {targets.waterGoalL} L
                        </div>
                      )}
                    </div>
                    <div className="card-ctrl-row">
                      {!cfg.collapsed && (
                        <button
                          type="button"
                          className="btn-glass interactive-press"
                          style={{ minHeight: 44 }}
                          onClick={() => onOpenAdd('water')}
                        >
                          + Log water
                        </button>
                      )}
                      {collapseChevron(cfg)}
                    </div>
                  </div>
                  {!cfg.collapsed && (
                    <div className="card-body-collapse" style={{ marginTop: 8 }}>
                      <div className="steps-hero-row">
                        <div>
                          <span className="num" style={{ fontSize: cfg.size === 'compact' ? 24 : 30 }}>
                            {todayW.toFixed(2)}
                          </span>
                          <span className="weight-unit" style={{ marginLeft: 6 }}>
                            / {targets.waterGoalL} L
                          </span>
                        </div>
                        <span className={`chip chip-lg ${waterPct >= 100 ? 'chip-ok' : 'chip-neutral'}`}>
                          {waterPct}%
                        </span>
                      </div>
                      <div className="bar-track" style={{ height: 7, marginTop: 10 }}>
                        <div className="bar-fill fill-accent" style={{ width: `${waterPct}%` }} />
                      </div>
                    </div>
                  )}
                </section>
              );
            }

            if (cfg.id === 'weight') {
              return (
                <section key={cfg.id} className={`glass card card-animate ${sizeCls}`} aria-label="Weight">
                  {renderCardControls(cfg)}
                  <div className="weight-top">
                    <div>
                      <div className="card-kicker">Weight</div>
                      <div className="weight-val-row">
                        <span className="num weight-val" style={{ fontSize: cfg.size === 'compact' ? 28 : 34 }}>
                          {lastWt.toFixed(2)}
                        </span>
                        <span className="weight-unit">kg</span>
                      </div>
                      {!cfg.collapsed && (
                        <div className="weight-sub">
                          {Math.max(0, lastWt - targets.targetWeightKg).toFixed(2)} kg to your{' '}
                          {targets.targetWeightKg.toFixed(1)} kg goal
                        </div>
                      )}
                    </div>
                    <div className="card-ctrl-row">
                      <span className={`chip chip-lg ${weekDrop >= 0 ? 'chip-ok' : 'chip-under'}`}>
                        {weightDays.length > 1 ? `${Math.abs(weekDrop).toFixed(2)} kg` : 'Baseline'}
                      </span>
                      {collapseChevron(cfg)}
                    </div>
                  </div>
                  {!cfg.collapsed && (
                    <div className="card-body-collapse">
                      <div style={{ marginTop: 8 }}>
                        <svg viewBox="0 0 310 84" width="100%" role="img" aria-label="Weight trend" style={{ display: 'block' }}>
                          <defs>
                            <linearGradient id="wFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0" style={{ stopColor: 'var(--accent-to)', stopOpacity: 0.24 }} />
                              <stop offset="1" style={{ stopColor: 'var(--accent-to)', stopOpacity: 0 }} />
                            </linearGradient>
                          </defs>
                          {areaPath && <path d={areaPath} fill="url(#wFill)" />}
                          {sparkPts.length > 1 && (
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
                          {sparkPts.length > 1 && (
                            <circle cx={sparkPts[0].x.toFixed(1)} cy={sparkPts[0].y.toFixed(1)} r="4" style={{ fill: 'var(--white)', stroke: 'var(--accent-solid)' }} strokeWidth="2" />
                          )}
                          {sparkPts.length > 0 && (
                            <circle cx={sparkPts[sparkPts.length - 1].x.toFixed(1)} cy={sparkPts[sparkPts.length - 1].y.toFixed(1)} r="4.5" style={{ fill: 'var(--accent-solid)', stroke: 'var(--white)' }} strokeWidth="2" />
                          )}
                          {sparkPts.length > 1 && (
                            <text x={sparkPts[0].x.toFixed(1)} y={Math.max(12, sparkPts[0].y - 11).toFixed(1)} fontSize="11" style={{ fill: 'var(--ink-muted)' }} fontFamily="var(--font-body)">
                              {firstWt.toFixed(2)}
                            </text>
                          )}
                          {sparkPts.length > 0 && (
                            <text x={sparkPts[sparkPts.length - 1].x.toFixed(1)} y={Math.max(12, sparkPts[sparkPts.length - 1].y - 12).toFixed(1)} fontSize="11" fontWeight="600" style={{ fill: 'var(--ink)' }} textAnchor={sparkPts.length === 1 ? 'middle' : 'end'} fontFamily="var(--font-body)">
                              {lastWt.toFixed(2)}
                            </text>
                          )}
                          {sparkPts.map((p, idx) => (
                            <text key={p.d.date} x={p.x.toFixed(1)} y="80" fontSize="11" fontWeight={idx === sparkPts.length - 1 ? 600 : 400} style={{ fill: idx === sparkPts.length - 1 ? 'var(--ink)' : 'var(--ink-muted)' }} textAnchor="middle" fontFamily="var(--font-body)">
                              {formatDayNumber(p.d.date)}
                            </text>
                          ))}
                        </svg>
                      </div>
                      <div className="card-divider-footer">
                        Goal pace {targets.weeklyLossMinKg.toFixed(2)}&ndash;{targets.weeklyLossMaxKg.toFixed(2)} kg per week
                      </div>
                    </div>
                  )}
                </section>
              );
            }

            if (cfg.id === 'steps_days') {
              return (
                <div key={cfg.id} className="card-animate">
                  {renderCardControls(cfg)}
                  <div className="two-tiles">
                    <section className={`glass tile ${sizeCls}`} aria-label="Steps">
                      <div className="card-head-row">
                        <div className="card-kicker">Steps</div>
                        {collapseChevron(cfg)}
                      </div>
                      <div className="num tile-val">{todaySteps.toLocaleString()}</div>
                      {!cfg.collapsed && (
                        <>
                          <div className="tile-sub">
                            {stepsToGo > 0
                              ? `of ${targets.targetSteps.toLocaleString()} \u00b7 ${stepsToGo.toLocaleString()} left`
                              : `of ${targets.targetSteps.toLocaleString()} \u00b7 goal met`}
                          </div>
                          <div className="bar-track" style={{ marginTop: 10 }}>
                            <div
                              className="bar-fill fill-accent"
                              style={{ width: `${Math.min(100, (todaySteps / Math.max(1, targets.targetSteps)) * 100).toFixed(0)}%` }}
                            />
                          </div>
                        </>
                      )}
                    </section>
                    <section className={`tile-dark ${sizeCls}`} aria-label="Days logged">
                      <div className="card-kicker">Days logged</div>
                      <div className="num tile-val">{totalDays}</div>
                      {!cfg.collapsed && (
                        <div className="tile-sub">
                          {todayMeals} {todayMeals === 1 ? 'meal' : 'meals'} logged
                        </div>
                      )}
                    </section>
                  </div>
                </div>
              );
            }

            if (cfg.id === 'averages') {
              return (
                <section key={cfg.id} className={`glass card card-animate ${sizeCls}`} aria-label="Period averages">
                  {renderCardControls(cfg)}
                  <div className="card-head-row">
                    <h2 className="card-heading">
                      {preset === '7d' ? '7-day average' : `Period average (${filteredRollups.length}d)`}
                    </h2>
                    <div className="card-ctrl-row">
                      {preset !== '7d' && <span className="chip chip-neutral">{rangeBadgeText}</span>}
                      {collapseChevron(cfg)}
                    </div>
                  </div>
                  {!cfg.collapsed && (
                    <div className="avg-grid">
                      {avgCells.map((c, idx) => (
                        <div key={c.label} className={idx < 3 ? 'avg-cell-top' : 'avg-cell-bot'}>
                          <div className="avg-label">{c.label}</div>
                          <div className="avg-num-row">
                            <span className="num avg-num">{c.val}</span>
                            {c.unit && <span className="avg-unit">{c.unit}</span>}
                          </div>
                          <div className="avg-target">{c.target}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            }

            if (cfg.id === 'calories_chart') {
              return (
                <section key={cfg.id} className={`glass card card-animate ${sizeCls}`} aria-label="Daily calories">
                  {renderCardControls(cfg)}
                  <div className="card-head-row">
                    <div>
                      <h2 className="card-heading">Calories</h2>
                      <div className="weight-sub">
                        {chartDays.length} {chartDays.length === 1 ? 'day' : 'days'} &middot; target{' '}
                        {targets.kcalMin.toLocaleString()}&ndash;{targets.kcalMax.toLocaleString()} kcal
                      </div>
                    </div>
                    {collapseChevron(cfg)}
                  </div>
                  {!cfg.collapsed && (
                    <div className="card-body-collapse">
                      <div className="legend-row">
                        <span className="legend-item"><span className="swatch swatch-ok" />On target</span>
                        <span className="legend-item"><span className="swatch swatch-under" />Under</span>
                        <span className="legend-item"><span className="swatch swatch-over" />Over</span>
                      </div>
                      <div style={{ marginTop: 12 }}>
                        <svg viewBox="0 0 310 156" width="100%" role="img" aria-label="Daily calories chart" style={{ display: 'block' }}>
                          <defs>
                            <pattern id="overHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                              <rect width="6" height="6" style={{ fill: 'var(--over)' }} />
                              <rect width="2" height="6" style={{ fill: 'var(--over-hatch)' }} />
                            </pattern>
                          </defs>
                          <g style={{ stroke: 'var(--hairline)' }} strokeWidth="1">
                            <line x1="30" x2="310" y1={topY} y2={topY} />
                            <line x1="30" x2="310" y1={yFor(maxScale / 2)} y2={yFor(maxScale / 2)} />
                          </g>
                          <line x1="30" x2="310" y1={baseY} y2={baseY} style={{ stroke: 'var(--axis-line)' }} strokeWidth="1" />
                          <g fontSize="10.5" style={{ fill: 'var(--ink-muted)' }} fontFamily="var(--font-body)">
                            <text x="0" y="11.5">{(maxScale / 1000).toFixed(1)}k</text>
                            <text x="0" y="71.5">{(maxScale / 2000).toFixed(1)}k</text>
                            <text x="0" y="131.5">0</text>
                          </g>
                          <rect x="30" y={bandTop.toFixed(1)} width="280" height={bandH.toFixed(1)} style={{ fill: 'var(--ok)' }} opacity="0.16" />
                          {chartDays.map((d, i) => {
                            const slotW = 280 / Math.max(1, chartDays.length);
                            const barW = 22;
                            const xLeft = chartDays.length === 1 ? 159 : 30 + i * slotW + (slotW - barW) / 2;
                            const yTop = Math.min(baseY - 4, yFor(d.calories));
                            const fill =
                              d.statusKind === 'ok'
                                ? 'var(--ok)'
                                : d.statusKind === 'under'
                                  ? 'var(--under)'
                                  : 'url(#overHatch)';
                            const isLast = i === chartDays.length - 1;
                            const isOutlier = d.calories === maxDayKcal || d.calories === minDayKcal;
                            return (
                              <g key={d.date}>
                                <path
                                  className="bar-grow"
                                  d={`M${xLeft.toFixed(1)} ${baseY} V${(yTop + 4).toFixed(1)} a4 4 0 0 1 4 -4 h${barW - 8} a4 4 0 0 1 4 4 V${baseY} Z`}
                                  style={{ fill }}
                                >
                                  <title>{`${formatShortDay(d.date)}: ${d.calories.toLocaleString()} kcal`}</title>
                                </path>
                                {isOutlier && (
                                  <text x={(xLeft + barW / 2).toFixed(1)} y={(yTop - 6).toFixed(1)} fontSize="11" fontWeight="600" style={{ fill: 'var(--ink)' }} textAnchor="middle" fontFamily="var(--font-body)">
                                    {d.calories.toLocaleString()}
                                  </text>
                                )}
                                <text x={(xLeft + barW / 2).toFixed(1)} y="148" fontSize="11" fontWeight={isLast ? 600 : 400} style={{ fill: isLast ? 'var(--ink)' : 'var(--ink-muted)' }} textAnchor="middle" fontFamily="var(--font-body)">
                                  {isLast && preset === '7d' ? 'Today' : formatDayNumber(d.date)}
                                </text>
                              </g>
                            );
                          })}
                        </svg>
                      </div>
                    </div>
                  )}
                </section>
              );
            }

            // rollup table
            return (
              <section key={cfg.id} className={`glass table-card card-animate ${sizeCls}`} aria-label="Daily rollup">
                {renderCardControls(cfg)}
                <div className="card-head-row table-head-pad">
                  <h2 className="card-heading">Daily rollup</h2>
                  <div className="card-ctrl-row">
                    <span className="chip chip-lg chip-neutral">{rangeBadgeText}</span>
                    {collapseChevron(cfg)}
                  </div>
                </div>
                {!cfg.collapsed && (
                  <table className="glass-table">
                    <thead>
                      <tr>
                        <th scope="col" className="col-date">Date</th>
                        <th scope="col" className="col-kcal">Kcal</th>
                        <th scope="col" className="col-macros">P / C / F</th>
                        <th scope="col" className="col-status">Status</th>
                        <th scope="col" className="col-wt">Wt (kg)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...filteredRollups].reverse().map((d, idx) => {
                        const chipCls =
                          d.statusKind === 'ok' ? 'chip-ok' : d.statusKind === 'under' ? 'chip-under' : 'chip-over';
                        const chipLabel = d.statusKind === 'ok' ? 'On target' : fmtDelta(d.statusDelta);
                        return (
                          <tr key={d.date} className={idx === 0 ? 'is-today' : undefined}>
                            <th scope="row" className="col-date" style={{ fontWeight: 400 }}>
                              <div className="date-main">{formatShortDay(d.date)}</div>
                              <div className="date-sub">
                                {d.mealsCount} {d.mealsCount === 1 ? 'meal' : 'meals'}
                              </div>
                            </th>
                            <td className="td-right td-strong">{d.calories.toLocaleString()}</td>
                            <td className="td-center">{d.protein}/{d.carbs}/{d.fat}</td>
                            <td className="td-center"><span className={`chip ${chipCls}`}>{chipLabel}</span></td>
                            <td className="td-right">{d.weightKg != null ? d.weightKg.toFixed(2) : '\u2014'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </section>
            );
          })}
      </main>

      {/* Date Range Drawer */}
      <Drawer
        anchor="bottom"
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        PaperProps={{ className: 'glass-drawer-paper' }}
      >
        <div className="sheet-handle" />
        <div className="card-head-row" style={{ marginBottom: 12 }}>
          <h2 className="card-heading">Summary date range</h2>
          <button
            type="button"
            className="ghost-icon-btn interactive-press"
            aria-label="Close filters dialog"
            onClick={() => setFilterOpen(false)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="preset-row">
          {(
            [
              { id: '7d', label: 'Last 7 days' },
              { id: '30d', label: 'Last 30 days' },
              { id: 'all', label: 'All days' },
            ] as Array<{ id: DatePreset; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`interactive-press ${preset === opt.id ? 'btn-primary' : 'btn-glass'}`}
              onClick={() => {
                setPreset(opt.id);
                setFilterOpen(false);
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="card-divider-footer">
          <div style={{ marginBottom: 8, fontWeight: 600, color: 'var(--ink)' }}>
            Or choose custom date range
          </div>
          <div className="grid-2" style={{ marginBottom: 12 }}>
            <div>
              <label className="field-label" htmlFor="sumFromDate">From</label>
              <input id="sumFromDate" type="date" className="glass-input" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
            </div>
            <div>
              <label className="field-label" htmlFor="sumToDate">To</label>
              <input id="sumToDate" type="date" className="glass-input" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
            </div>
          </div>
          <button
            type="button"
            className="btn-accent interactive-press"
            style={{ width: '100%' }}
            onClick={() => {
              setPreset('custom');
              setFilterOpen(false);
            }}
          >
            Apply custom range
          </button>
        </div>
      </Drawer>
    </div>
  );
}
