/**
 * @file Accessible Cobalt Glass SVG chart primitives (Sparkline, BarChart, RangeBand).
 */
import type { ReactElement } from 'react';
import { cn } from '../../lib/cn';

export interface SparklinePoint {
  label: string;
  value: number;
}

export interface SparklineProps {
  points: ReadonlyArray<SparklinePoint>;
  unit?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Tight-Y-range SVG sparkline showing hollow start node, filled end node, and endpoint labels.
 */
export function Sparkline({
  points,
  unit = '',
  ariaLabel = 'Trend sparkline',
  className,
}: SparklineProps): ReactElement {
  const width = 310;
  const height = 84;
  const padX = 14;
  const padTop = 16;
  const padBottom = 22;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  if (points.length === 0) {
    return (
      <div
        className={cn('cobalt-panel rounded-md p-3 text-center text-xs text-ink-muted', className)}
      >
        No trend data yet
      </div>
    );
  }

  const values = points.map((p) => p.value);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = rawMax - rawMin || 1;
  const minVal = rawMin - span * 0.12;
  const maxVal = rawMax + span * 0.12;
  const range = maxVal - minVal || 1;

  const coords = points.map((pt, idx) => {
    const x = points.length === 1 ? width / 2 : padX + (idx / (points.length - 1)) * plotW;
    const y = padTop + (1 - (pt.value - minVal) / range) * plotH;
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const first = coords[0]!;
  const last = coords[coords.length - 1]!;
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${first.x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ariaLabel}
      className={cn('w-full overflow-visible', className)}
    >
      <defs>
        <linearGradient id="cobaltSparkArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.24" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#cobaltSparkArea)" className="text-primary" />
      <path
        d={linePath}
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary"
      />
      <circle
        cx={first.x}
        cy={first.y}
        r="3.5"
        strokeWidth="2"
        className="fill-bar-dot stroke-primary"
      />
      <circle cx={last.x} cy={last.y} r="4" className="fill-primary" />
      <text
        x={first.x}
        y={padTop - 4}
        textAnchor="start"
        className="fill-ink-muted text-[10px] font-semibold"
      >
        {first.value}
        {unit}
      </text>
      <text x={last.x} y={padTop - 4} textAnchor="end" className="fill-ink text-[10px] font-bold">
        {last.value}
        {unit}
      </text>
      <text
        x={first.x}
        y={height - 4}
        textAnchor="start"
        className="fill-ink-muted text-[10px] font-medium"
      >
        {first.label}
      </text>
      <text
        x={last.x}
        y={height - 4}
        textAnchor="end"
        className="fill-ink text-[10px] font-semibold"
      >
        {last.label}
      </text>
    </svg>
  );
}

export interface BarDatum {
  label: string;
  value: number;
  tone?: 'ok' | 'under' | 'over';
  isToday?: boolean;
}

export interface BarChartProps {
  bars: ReadonlyArray<BarDatum>;
  targetMin?: number;
  targetMax?: number;
  ariaLabel?: string;
  className?: string;
}

const BAR_FILL = {
  ok: 'fill-primary',
  under: 'fill-warning',
  over: 'fill-danger',
};

/**
 * SVG vertical bar chart with optional translucent target RangeBand and status bar colors.
 */
export function BarChart({
  bars,
  targetMin,
  targetMax,
  ariaLabel = 'Daily intake chart',
  className,
}: BarChartProps): ReactElement {
  const width = 310;
  const height = 156;
  const leftPad = 30;
  const rightPad = 8;
  const topPad = 14;
  const bottomPad = 24;
  const plotW = width - leftPad - rightPad;
  const plotH = height - topPad - bottomPad;

  const maxData = Math.max(targetMax ?? 0, ...bars.map((b) => b.value), 100);
  const yMax = Math.ceil(maxData / 500) * 500;
  const yFor = (val: number): number => topPad + (1 - Math.min(1, val / yMax)) * plotH;
  const slotW = bars.length > 0 ? plotW / bars.length : plotW;
  const barW = Math.min(22, Math.max(10, slotW * 0.56));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ariaLabel}
      className={cn('w-full', className)}
    >
      {typeof targetMin === 'number' && typeof targetMax === 'number' ? (
        <RangeBand x={leftPad} width={plotW} yTop={yFor(targetMax)} yBottom={yFor(targetMin)} />
      ) : null}
      {[0.5, 1].map((frac) => {
        const val = Math.round(yMax * frac);
        const y = yFor(val);
        return (
          <g key={val}>
            <line
              x1={leftPad}
              y1={y}
              x2={width - rightPad}
              y2={y}
              strokeWidth="1"
              className="stroke-track"
            />
            <text
              x={leftPad - 6}
              y={y + 3}
              textAnchor="end"
              className="fill-ink-muted text-[9px] font-medium"
            >
              {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
            </text>
          </g>
        );
      })}
      <line
        x1={leftPad}
        y1={topPad + plotH}
        x2={width - rightPad}
        y2={topPad + plotH}
        strokeWidth="1"
        className="stroke-track"
      />
      {bars.map((bar, idx) => {
        const barX = leftPad + idx * slotW + (slotW - barW) / 2;
        const barY = yFor(bar.value);
        const barH = Math.max(2, topPad + plotH - barY);
        const tone = bar.tone ?? 'ok';
        return (
          <g key={`${bar.label}-${idx}`}>
            <title>
              {bar.label}: {Math.round(bar.value)}
            </title>
            <rect x={barX} y={barY} width={barW} height={barH} rx="4" className={BAR_FILL[tone]} />
            <circle cx={barX + barW / 2} cy={barY + 5} r="2" className="fill-bar-dot" />
            <text
              x={barX + barW / 2}
              y={height - 6}
              textAnchor="middle"
              className={cn(
                'text-[10px]',
                bar.isToday ? 'fill-ink font-bold' : 'fill-ink-muted font-medium',
              )}
            >
              {bar.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export interface RangeBandProps {
  x: number;
  width: number;
  yTop: number;
  yBottom: number;
}

/**
 * Target range horizontal band rendered inside SVG BarChart coordinates.
 */
export function RangeBand({ x, width, yTop, yBottom }: RangeBandProps): ReactElement {
  const bandHeight = Math.max(2, yBottom - yTop);
  return (
    <g aria-hidden="true">
      <rect
        x={x}
        y={yTop}
        width={width}
        height={bandHeight}
        fill="currentColor"
        fillOpacity="0.1"
        className="text-primary"
      />
      <line
        x1={x}
        y1={yTop}
        x2={x + width}
        y2={yTop}
        strokeDasharray="3 3"
        strokeWidth="1"
        className="stroke-primary/50"
      />
    </g>
  );
}
