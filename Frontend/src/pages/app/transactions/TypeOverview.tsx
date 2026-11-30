import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import CategoryBars from '../../../components/charts/CategoryBars';
import { categoryMeta, type TxType } from '../../../data/categories';
import { getSummary, type Summary } from '../../../api/transactions';
import { monthKey, monthLabel, pctChange, useMoney } from '../../../utils/format';

/** Header cards for the Income / Expenses pages: this month, change vs last month, top category, breakdown. */
export default function TypeOverview({ type, refreshKey }: { type: TxType; refreshKey: number }) {
  const money = useMoney();
  const [s, setS] = useState<Summary | null>(null);

  useEffect(() => {
    let alive = true;
    getSummary(monthKey())
      .then((r) => alive && setS(r))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [refreshKey]);

  if (!s) return <div className="overview overview--loading" />;

  const now = s.thisMonth[type];
  const before = s.lastMonth[type];
  const change = pctChange(now, before);
  const rows = s.byCategory[type];
  const top = rows[0];
  const TopIcon = top ? categoryMeta(type, top.category).icon : null;
  const isIncome = type === 'income';
  // For income, going up is good; for expenses, going down is good.
  const good = change === null ? null : isIncome ? change >= 0 : change <= 0;
  const avg = s.series.reduce((sum, m) => sum + m[type], 0) / s.series.length;

  return (
    <div className={`overview overview--${type}`}>
      <div className="overview__stats">
        <article className="ostat ostat--main">
          <span>{isIncome ? 'Income' : 'Spent'} in {monthLabel(s.month, 'long')}</span>
          <strong>{money(now)}</strong>
          <small className={good === null ? '' : good ? 'is-good' : 'is-bad'}>
            {change === null ? (
              <>
                <Minus size={14} /> No data for last month
              </>
            ) : (
              <>
                {change >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                {Math.abs(change).toFixed(0)}% vs last month ({money(before)})
              </>
            )}
          </small>
        </article>
        <article className="ostat">
          <span>Monthly average</span>
          <strong>{money(avg)}</strong>
          <small>Over the last 6 months</small>
        </article>
        <article className="ostat">
          <span>{isIncome ? 'Top source' : 'Biggest category'}</span>
          <strong className="ostat__cat">
            {TopIcon && <TopIcon size={20} />}
            {top ? categoryMeta(type, top.category).label : '—'}
          </strong>
          <small>{top ? `${money(top.total)} this month` : 'Nothing this month yet'}</small>
        </article>
      </div>

      {rows.length > 0 && (
        <section className="panel overview__breakdown">
          <div className="panel__head">
            <h3>{isIncome ? 'Where your money came from' : 'Where your money went'}</h3>
            <span className="panel__sub">{monthLabel(s.month, 'long')}</span>
          </div>
          <CategoryBars type={type} rows={rows} />
        </section>
      )}
    </div>
  );
}
