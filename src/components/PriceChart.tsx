import { useId } from 'react';
import { formatMonthDay, money } from '../lib/format';
import type { HistoryPoint } from '../lib/types';

export function PriceChart({ points }: { points: HistoryPoint[] }) {
  const gradientId = `pc-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length < 2) return null;

  const W = 320;
  const H = 138;
  const left = 38;
  const right = 14;
  const top = 16;
  const bottom = 28;
  const prices = sorted.map((p) => p.price);
  let min = Math.min(...prices);
  let max = Math.max(...prices);
  if (max - min < 0.01) {
    max += 1;
    min = Math.max(0, min - 1);
  }
  const pad = (max - min) * 0.12;
  const lo = Math.max(0, min - pad);
  const hi = max + pad;
  const n = sorted.length;
  const x = (i: number) => left + (i * (W - left - right)) / (n - 1);
  const y = (price: number) => top + ((hi - price) / (hi - lo)) * (H - top - bottom);
  const linePath = sorted
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.price).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${x(n - 1).toFixed(1)},${H - bottom} L${x(0).toFixed(1)},${H - bottom} Z`;
  const first = sorted[0].price;
  const last = sorted[n - 1].price;
  const color = last < first - 0.001 ? '#0D8A56' : last > first + 0.001 ? '#D24A2A' : '#0D8CE8';
  const xLabels = n <= 3 ? sorted.map((p, i) => ({ i, text: formatMonthDay(p.date) })) : [
    { i: 0, text: formatMonthDay(sorted[0].date) },
    { i: n - 1, text: formatMonthDay(sorted[n - 1].date) },
  ];

  return (
    <div className="price-chart-wrap">
      <svg
        className="price-chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`价格历史：从 ${money(first)} 到 ${money(last)}，共 ${n} 个记录点`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.2" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((ratio) => {
          const gy = top + ratio * (H - top - bottom);
          const value = hi - ratio * (hi - lo);
          return (
            <g key={ratio}>
              <line x1={left} x2={W - right} y1={gy} y2={gy} stroke="#D9EAF7" strokeWidth="1" strokeDasharray={ratio === 0.5 ? '3 4' : undefined} />
              <text x={left - 7} y={gy + 3} textAnchor="end" fontSize="9" fill="#6B869E">
                {money(value)}
              </text>
            </g>
          );
        })}
        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path d={linePath} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        {sorted.map((p, i) => (
          <g key={`${p.date}-${p.price}-${i}`}>
            <circle cx={x(i)} cy={y(p.price)} r="4.6" fill="#FFFFFF" stroke={color} strokeWidth="2.4" />
            {i === n - 1 && (
              <text x={Math.min(x(i), W - right - 6)} y={Math.max(y(p.price) - 10, 11)} textAnchor="end" fontSize="10.5" fontWeight="700" fill="#0D2438">
                {money(p.price)}
              </text>
            )}
          </g>
        ))}
        {xLabels.map((label) => (
          <text
            key={label.i}
            x={x(label.i)}
            y={H - 7}
            textAnchor={label.i === 0 ? 'start' : label.i === n - 1 ? 'end' : 'middle'}
            fontSize="9"
            fill="#6B869E"
          >
            {label.text}
          </text>
        ))}
      </svg>
    </div>
  );
}
