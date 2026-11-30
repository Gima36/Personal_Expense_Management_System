import { categoryMeta, type TxType } from '../../data/categories';
import { useMoney } from '../../utils/format';

interface Props {
  type: TxType;
  rows: { category: string; total: number; count: number }[];
  /** Show at most this many rows; the rest fold into "Other categories". */
  max?: number;
}

/** Ranked horizontal bars — one hue per type (blue income / red expenses), each row labelled. */
export default function CategoryBars({ type, rows, max = 6 }: Props) {
  const money = useMoney();
  const total = rows.reduce((s, r) => s + r.total, 0);
  if (!rows.length || total <= 0) return null;

  let shown = rows;
  if (rows.length > max) {
    const rest = rows.slice(max - 1);
    shown = [
      ...rows.slice(0, max - 1),
      { category: '__rest', total: rest.reduce((s, r) => s + r.total, 0), count: rest.reduce((s, r) => s + r.count, 0) },
    ];
  }
  const top = Math.max(...shown.map((r) => r.total));

  return (
    <ul className={`cbars cbars--${type}`}>
      {shown.map((r) => {
        const meta = r.category === '__rest' ? null : categoryMeta(type, r.category);
        const Icon = meta?.icon;
        const pct = (r.total / total) * 100;
        return (
          <li key={r.category} title={`${r.count} transaction${r.count === 1 ? '' : 's'}`}>
            <div className="cbars__label">
              <span className="cbars__name">
                {Icon && <Icon size={15} />}
                {meta?.label ?? 'Other categories'}
              </span>
              <span className="cbars__value">
                {money(r.total)} <em>{pct < 1 ? '<1' : Math.round(pct)}%</em>
              </span>
            </div>
            <div className="cbars__track">
              <span style={{ width: `${Math.max(2, (r.total / top) * 100)}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
