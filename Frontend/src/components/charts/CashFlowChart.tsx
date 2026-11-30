import { useState } from 'react';
import { useMoney } from '../../utils/format';

export interface CashFlowPoint {
  key: string;
  /** Short axis label, e.g. "Nov", "3", "Nov 3". */
  label: string;
  /** Full label for the tooltip and the screen-reader table. */
  longLabel: string;
  income: number;
  expense: number;
}

/** Round y-axis ticks (steps of 1, 2 or 5 × 10^n) covering the largest value with about 4 gridlines. */
function niceTicks(v: number) {
  if (v <= 0) return [0, 25, 50, 75, 100];
  const raw = v / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / mag;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag;
  const top = Math.ceil(v / step) * step;
  const ticks = [];
  for (let t = 0; t <= top + step / 2; t += step) ticks.push(t);
  return ticks;
}

interface Props {
  data: CashFlowPoint[];
  /** Describes the whole chart for screen readers. */
  ariaLabel: string;
  height?: number;
}

/**
 * Grouped bars: income (blue) vs expenses (red) per period, sharing one money axis.
 * Hover / focus shows a tooltip with the net; a hidden table carries the same numbers for screen readers.
 */
export default function CashFlowChart({ data, ariaLabel, height = 240 }: Props) {
  const money = useMoney();
  const [hover, setHover] = useState<number | null>(null);

  const W = 640;
  const H = height;
  const pad = { top: 12, right: 8, bottom: 28, left: 56 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const ticks = niceTicks(Math.max(0, ...data.map((d) => Math.max(d.income, d.expense))));
  const max = ticks[ticks.length - 1];
  const slot = innerW / Math.max(1, data.length);
  const gap = data.length > 20 ? 1 : 2;
  const barW = Math.max(2, Math.min(22, (slot - 4) / 2 - gap));
  // Thin out axis labels so they never collide (~1 label per 44px).
  const labelEvery = Math.max(1, Math.ceil(44 / slot));
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;

  /** Bar with rounded top corners only, anchored to the baseline. */
  const bar = (x: number, v: number) => {
    const h = Math.max(0, (v / max) * innerH);
    if (h === 0) return '';
    const r = Math.min(4, h, barW / 2);
    const top = pad.top + innerH - h;
    const base = pad.top + innerH;
    return `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${base} Z`;
  };

  const active = hover !== null ? data[hover] : null;
  const tipLeft = hover !== null ? ((pad.left + slot * hover + slot / 2) / W) * 100 : 0;

  return (
    <div className="mchart">
      <div className="mchart__legend">
        <span><i className="dot dot--blue" /> Income</span>
        <span><i className="dot dot--red" /> Expenses</span>
      </div>
      <div className="mchart__wrap">
        <svg viewBox={`0 0 ${W} ${H}`} className="mchart__svg" role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'mchart__base' : 'mchart__grid'} />
              <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="mchart__tick">
                {money(t, true)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = pad.left + slot * i + slot / 2;
            return (
              <g key={d.key}>
                {hover === i && <rect x={pad.left + slot * i + 1} y={pad.top} width={Math.max(2, slot - 2)} height={innerH} rx={6} className="mchart__hoverband" />}
                <path d={bar(cx - barW - gap / 2, d.income)} className="mchart__bar mchart__bar--income" />
                <path d={bar(cx + gap / 2, d.expense)} className="mchart__bar mchart__bar--expense" />
                {i % labelEvery === 0 && (
                  <text x={cx} y={H - 8} textAnchor="middle" className="mchart__tick">
                    {d.label}
                  </text>
                )}
                {/* hit area covers the whole slot, bigger than the bars */}
                <rect
                  x={pad.left + slot * i}
                  y={pad.top}
                  width={slot}
                  height={innerH + pad.bottom}
                  fill="transparent"
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  tabIndex={0}
                  aria-label={`${d.longLabel}: income ${money(d.income)}, expenses ${money(d.expense)}`}
                />
              </g>
            );
          })}
        </svg>

        {active && (
          <div
            className={`mchart__tip ${tipLeft < 50 ? 'mchart__tip--after' : 'mchart__tip--before'}`}
            style={{ left: `${tipLeft}%` }}
            role="status"
          >
            <strong>{active.longLabel}</strong>
            <span><i className="dot dot--blue" /> Income <b>{money(active.income)}</b></span>
            <span><i className="dot dot--red" /> Expenses <b>{money(active.expense)}</b></span>
            <span className="mchart__tip-net">
              Net <b>{money(active.income - active.expense)}</b>
            </span>
          </div>
        )}
      </div>

      {/* A table can't be shrunk to 1px, so the hiding wrapper is a div. */}
      <div className="sr-only">
      <table>
        <caption>{ariaLabel}</caption>
        <thead>
          <tr><th>Period</th><th>Income</th><th>Expenses</th></tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <td>{d.longLabel}</td>
              <td>{money(d.income)}</td>
              <td>{money(d.expense)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
