import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Printer,
  Download,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Percent,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Lightbulb,
  BarChart3,
  Repeat,
  CalendarDays,
  Wallet,
} from 'lucide-react';
import Alert from '../../../components/Alert';
import CashFlowChart, { type CashFlowPoint } from '../../../components/charts/CashFlowChart';
import { TxRow } from '../../../components/transactions/TransactionList';
import { useAuth } from '../../../context/AuthContext';
import { categoryMeta, paymentLabel, type TxType } from '../../../data/categories';
import { getReport, type CategoryRow, type Report } from '../../../api/reports';
import { exportTransactions } from '../../../api/transactions';
import { errorMessage } from '../../../api/client';
import { formatDate, parseISODate, pctChange, toISODate, useMoney } from '../../../utils/format';

type Preset = 'this_month' | 'last_month' | 'last_3' | 'last_6' | 'this_year' | 'last_12' | 'custom';

const PRESETS: { key: Preset; label: string }[] = [
  { key: 'this_month', label: 'This month' },
  { key: 'last_month', label: 'Last month' },
  { key: 'last_3', label: 'Last 3 months' },
  { key: 'last_6', label: 'Last 6 months' },
  { key: 'this_year', label: 'This year' },
  { key: 'last_12', label: 'Last 12 months' },
  { key: 'custom', label: 'Custom range' },
];

function presetRange(p: Preset): { from: string; to: string } | null {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const endOfMonth = toISODate(new Date(y, m + 1, 0));
  switch (p) {
    case 'this_month':
      return { from: toISODate(new Date(y, m, 1)), to: endOfMonth };
    case 'last_month':
      return { from: toISODate(new Date(y, m - 1, 1)), to: toISODate(new Date(y, m, 0)) };
    case 'last_3':
      return { from: toISODate(new Date(y, m - 2, 1)), to: endOfMonth };
    case 'last_6':
      return { from: toISODate(new Date(y, m - 5, 1)), to: endOfMonth };
    case 'this_year':
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    case 'last_12':
      return { from: toISODate(new Date(y, m - 11, 1)), to: endOfMonth };
    default:
      return null;
  }
}

const short = (s: string) => formatDate(s, { day: 'numeric', month: 'short' });

/** Axis + tooltip labels for each bucket, depending on how the API grouped the range. */
function toPoints(r: Report): CashFlowPoint[] {
  return r.series.map((b) => {
    if (r.granularity === 'day') {
      return { key: b.key, label: String(parseISODate(b.start).getDate()), longLabel: formatDate(b.start, { weekday: 'short', day: 'numeric', month: 'short' }), income: b.income, expense: b.expense };
    }
    if (r.granularity === 'week') {
      return { key: b.key, label: short(b.start), longLabel: b.start === b.end ? short(b.start) : `${short(b.start)} – ${short(b.end)}`, income: b.income, expense: b.expense };
    }
    const d = parseISODate(`${b.key}-01`);
    const partial = !b.start.endsWith('-01') || parseISODate(b.end).getDate() !== new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return {
      key: b.key,
      label: d.toLocaleDateString('en-US', { month: 'short' }),
      longLabel: `${d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}${partial ? ` (${short(b.start)} – ${short(b.end)})` : ''}`,
      income: b.income,
      expense: b.expense,
    };
  });
}

/** "▲ 12% vs previous" — green when the change is good news, red when it isn't. */
function Change({ now, before, goodWhenUp, points }: { now: number | null; before: number | null; goodWhenUp: boolean; points?: boolean }) {
  if (now === null || before === null) return <small className="kpi__change">No earlier data to compare</small>;
  const diff = points ? now - before : pctChange(now, before);
  if (diff === null) return <small className="kpi__change">No earlier data to compare</small>;
  if (Math.abs(diff) < 0.5) return <small className="kpi__change"><Minus size={13} /> Same as previous period</small>;
  const good = goodWhenUp ? diff > 0 : diff < 0;
  return (
    <small className={`kpi__change ${good ? 'is-good' : 'is-bad'}`}>
      {diff > 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
      {Math.abs(diff).toFixed(0)}
      {points ? ' pts' : '%'} vs previous period
    </small>
  );
}

function CategoryTable({ type, rows }: { type: TxType; rows: CategoryRow[] }) {
  const money = useMoney();
  if (!rows.length) return <p className="field-hint">No {type === 'income' ? 'income' : 'expenses'} in this period.</p>;
  const top = rows[0].total;
  return (
    <ul className={`cbars cbars--${type} rcats`}>
      {rows.map((r) => {
        const meta = categoryMeta(type, r.category);
        const ch = pctChange(r.total, r.previous);
        const good = ch === null || Math.abs(ch) < 0.5 ? null : type === 'income' ? ch > 0 : ch < 0;
        return (
          <li key={r.category}>
            <div className="cbars__label">
              <span className="cbars__name">
                <meta.icon size={15} /> {meta.label}
              </span>
              <span className="cbars__value">
                {money(r.total)} <em>{r.share < 1 ? '<1' : Math.round(r.share)}%</em>
              </span>
            </div>
            <div className="rcats__row">
              <div className="cbars__track">
                <span style={{ width: `${Math.max(2, (r.total / top) * 100)}%` }} />
              </div>
              <span className={`rcats__delta ${good === null ? 'is-new' : good ? 'is-good' : 'is-bad'}`} title={`Previous period: ${money(r.previous)}`}>
                {ch === null ? 'New' : `${ch > 0 ? '+' : ''}${Math.round(ch)}%`}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function insights(r: Report, money: (n: number) => string): string[] {
  const out: string[] = [];
  const t = r.totals;
  const p = r.previous;
  if (t.count === 0) return out;
  if (t.net >= 0 && t.income > 0) out.push(`You kept ${money(t.net)} — ${t.savingsRate?.toFixed(0)}% of what you earned.`);
  else if (t.net < 0) out.push(`You spent ${money(-t.net)} more than you earned in this period.`);
  const ch = pctChange(t.expense, p.expense);
  const prevLabel = `${formatDate(r.previousRange.from, { day: 'numeric', month: 'short' })} – ${formatDate(r.previousRange.to, { day: 'numeric', month: 'short' })}`;
  if (ch !== null && Math.abs(ch) >= 5) out.push(`Spending was ${Math.abs(ch).toFixed(0)}% ${ch < 0 ? 'lower' : 'higher'} than the previous period (${prevLabel}: ${money(p.expense)}).`);
  const topCat = r.categories.expense[0];
  if (topCat) out.push(`${categoryMeta('expense', topCat.category).label} was your biggest expense at ${money(topCat.total)} (${Math.round(topCat.share)}% of spending).`);
  const growing = r.categories.expense.filter((c) => c.previous > 0 && c.total - c.previous >= 20).sort((a, b) => b.total - b.previous - (a.total - a.previous))[0];
  if (growing) out.push(`${categoryMeta('expense', growing.category).label} grew the most: ${money(growing.total - growing.previous)} more than the previous period.`);
  const busiest = [...r.weekdays].sort((a, b) => b.average - a.average)[0];
  if (busiest && busiest.average > 0 && r.range.days >= 14) out.push(`You tend to spend the most on ${busiest.day}s (about ${money(busiest.average)} on average).`);
  if (r.recurring.share >= 1) out.push(`Regular payments made up ${Math.round(r.recurring.share)}% of your spending (${money(r.recurring.total)}).`);
  return out.slice(0, 5);
}

export default function ReportsPage() {
  const { user } = useAuth();
  const money = useMoney();
  const [preset, setPreset] = useState<Preset>('this_month');
  const [custom, setCustom] = useState(() => presetRange('this_month')!);
  const [catTab, setCatTab] = useState<TxType>('expense');
  const [data, setData] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const range = preset === 'custom' ? custom : presetRange(preset)!;
  const customInvalid = preset === 'custom' && (!custom.from || !custom.to || custom.to < custom.from);

  useEffect(() => {
    if (customInvalid) return;
    let current = true;
    setLoading(true);
    setError('');
    getReport(range.from, range.to)
      .then((r) => current && setData(r))
      .catch((e) => current && setError(errorMessage(e)))
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [range.from, range.to, customInvalid]);

  const points = useMemo(() => (data ? toPoints(data) : []), [data]);
  const tips = useMemo(() => (data ? insights(data, money) : []), [data, money]);
  const rangeText = `${formatDate(range.from)} – ${formatDate(range.to)}`;

  async function onExport() {
    setExporting(true);
    try {
      await exportTransactions({ from: range.from, to: range.to });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setExporting(false);
    }
  }

  const t = data?.totals;
  const p = data?.previous;
  const weekdayMax = data ? Math.max(...data.weekdays.map((w) => w.average)) : 0;
  const methodMax = data?.paymentMethods[0]?.total ?? 0;
  const empty = data && data.totals.count === 0;

  return (
    <div className="rep">
      {/* Only shown when printing */}
      <div className="rep__print-head">
        <strong>MoneyMate — financial report</strong>
        <span>
          {user?.firstName} {user?.lastName} · {rangeText} · printed {formatDate(toISODate(new Date()))}
        </span>
      </div>

      <div className="txp__head rep__head">
        <div>
          <h2>Reports &amp; analytics</h2>
          <p>{rangeText}{data ? ` · compared with ${formatDate(data.previousRange.from)} – ${formatDate(data.previousRange.to)}` : ''}</p>
        </div>
        <div className="txp__actions rep__actions">
          <button className="btn btn--outline" onClick={onExport} disabled={exporting || !data || !!empty}>
            {exporting ? <span className="spinner" /> : <Download size={16} />} Export CSV
          </button>
          <button className="btn btn--blue" onClick={() => window.print()} disabled={!data}>
            <Printer size={16} /> Print / save PDF
          </button>
        </div>
      </div>

      <div className="filters rep__filters">
        <div className="seg seg--wrap" role="radiogroup" aria-label="Period">
          {PRESETS.map((x) => (
            <button key={x.key} role="radio" aria-checked={preset === x.key} className={preset === x.key ? 'on' : ''} onClick={() => setPreset(x.key)}>
              {x.label}
            </button>
          ))}
        </div>
        {preset === 'custom' && (
          <div className="filters--dates rep__dates">
            <label>
              From
              <input type="date" value={custom.from} max={custom.to || undefined} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} />
            </label>
            <label>
              To
              <input type="date" value={custom.to} min={custom.from || undefined} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} />
            </label>
          </div>
        )}
      </div>

      {customInvalid && <Alert tone="info">Choose a start and end date (the end can't be before the start).</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      {!data && loading ? (
        <div className="skeleton-list">{[0, 1, 2, 3].map((i) => <span key={i} />)}</div>
      ) : data && t && p ? (
        <div className={`rep__body ${loading ? 'is-loading' : ''}`}>
          <section className="kpis">
            <article className="kpi kpi--income">
              <div className="kpi__top"><span>Income</span><TrendingUp size={18} /></div>
              <strong>{money(t.income)}</strong>
              <Change now={t.income} before={p.income} goodWhenUp />
            </article>
            <article className="kpi kpi--expense">
              <div className="kpi__top"><span>Expenses</span><TrendingDown size={18} /></div>
              <strong>{money(t.expense)}</strong>
              <Change now={t.expense} before={p.expense} goodWhenUp={false} />
            </article>
            <article className="kpi kpi--net">
              <div className="kpi__top"><span>Net saved</span><PiggyBank size={18} /></div>
              <strong className={t.net < 0 ? 'is-neg' : ''}>{t.net < 0 ? `−${money(-t.net)}` : money(t.net)}</strong>
              <small className="kpi__change">Previous period: {money(p.net)}</small>
            </article>
            <article className="kpi kpi--rate">
              <div className="kpi__top"><span>Savings rate</span><Percent size={18} /></div>
              <strong>{t.savingsRate === null ? '—' : `${t.savingsRate.toFixed(1)}%`}</strong>
              <Change now={t.savingsRate} before={p.savingsRate} goodWhenUp points />
            </article>
          </section>

          {empty ? (
            <div className="panel empty empty--big bempty">
              <BarChart3 size={34} />
              <h3>Nothing to report for this period</h3>
              <p>There are no transactions between {formatDate(range.from)} and {formatDate(range.to)}.</p>
              <Link to="/transactions?add=1" className="btn btn--blue">Add a transaction</Link>
            </div>
          ) : (
            <>
              <div className="rep__grid">
                <section className="panel rep__flow">
                  <div className="panel__head">
                    <h3>Cash flow</h3>
                    <span className="panel__sub">By {data.granularity}</span>
                  </div>
                  <CashFlowChart data={points} ariaLabel={`Income and expenses by ${data.granularity}, ${rangeText}`} />
                </section>

                <section className="panel rep__insights">
                  <div className="panel__head">
                    <h3>Insights</h3>
                    <Lightbulb size={18} className="rep__bulb" />
                  </div>
                  <ul className="insights">
                    {tips.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                  <div className="rep__facts">
                    <span><CalendarDays size={15} /> {data.range.days} days · {t.count} transactions</span>
                    <span><Wallet size={15} /> {money(t.avgDailySpend)} spent per day on average</span>
                    {data.recurring.count > 0 && (
                      <span><Repeat size={15} /> {money(data.recurring.total)} from regular payments</span>
                    )}
                  </div>
                </section>
              </div>

              <div className="rep__grid rep__grid--even">
                <section className="panel">
                  <div className="panel__head">
                    <h3>By category</h3>
                    <div className="seg seg--sm" role="radiogroup" aria-label="Category type">
                      <button role="radio" aria-checked={catTab === 'expense'} className={`${catTab === 'expense' ? 'on seg--expense' : ''}`} onClick={() => setCatTab('expense')}>Expenses</button>
                      <button role="radio" aria-checked={catTab === 'income'} className={`${catTab === 'income' ? 'on seg--income' : ''}`} onClick={() => setCatTab('income')}>Income</button>
                    </div>
                  </div>
                  <p className="rep__note">
                    Change compares with {formatDate(data.previousRange.from, { day: 'numeric', month: 'short' })} – {formatDate(data.previousRange.to, { day: 'numeric', month: 'short', year: 'numeric' })}.
                  </p>
                  <h4 className="rep__print-only rep__print-label">{catTab === 'expense' ? 'Expenses' : 'Income'}</h4>
                  <CategoryTable type={catTab} rows={data.categories[catTab]} />
                  {/* print shows both lists */}
                  <div className="rep__print-only">
                    <h4>{catTab === 'expense' ? 'Income' : 'Expenses'}</h4>
                    <CategoryTable type={catTab === 'expense' ? 'income' : 'expense'} rows={data.categories[catTab === 'expense' ? 'income' : 'expense']} />
                  </div>
                </section>

                <section className="panel">
                  <div className="panel__head">
                    <h3>Spending by day of week</h3>
                    <span className="panel__sub">Average per day</span>
                  </div>
                  <div className="wbars" role="img" aria-label={`Average spending per weekday: ${data.weekdays.map((w) => `${w.day} ${money(w.average)}`).join(', ')}`}>
                    {data.weekdays.map((w) => {
                      const isMax = w.average > 0 && w.average === weekdayMax;
                      return (
                        <div key={w.day} className={`wbars__col ${isMax ? 'is-max' : ''}`} title={`${w.day}: ${money(w.average)} on average (${money(w.total)} in total)`}>
                          <span className="wbars__val">{isMax ? money(w.average) : ''}</span>
                          <div className="wbars__track">
                            <span style={{ height: `${weekdayMax > 0 ? Math.max(w.average > 0 ? 3 : 0, (w.average / weekdayMax) * 100) : 0}%` }} />
                          </div>
                          <span className="wbars__day">{w.day.slice(0, 3)}</span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              <div className="rep__grid rep__grid--even">
                <section className="panel">
                  <div className="panel__head">
                    <h3>Largest expenses</h3>
                    <Link to="/expenses" className="panel__link">All expenses</Link>
                  </div>
                  {data.topExpenses.length ? (
                    <ul className="tx-list tx-list--compact">
                      {data.topExpenses.map((tx) => <TxRow key={tx.id} tx={tx} compact />)}
                    </ul>
                  ) : (
                    <p className="field-hint">No expenses in this period.</p>
                  )}
                </section>

                <section className="panel">
                  <div className="panel__head">
                    <h3>How you paid</h3>
                    <span className="panel__sub">Expenses by payment method</span>
                  </div>
                  {data.paymentMethods.length ? (
                    <ul className="cbars cbars--expense">
                      {data.paymentMethods.map((m) => (
                        <li key={m.method}>
                          <div className="cbars__label">
                            <span className="cbars__name">{paymentLabel(m.method)}</span>
                            <span className="cbars__value">
                              {money(m.total)} <em>{m.count} payment{m.count === 1 ? '' : 's'}</em>
                            </span>
                          </div>
                          <div className="cbars__track">
                            <span style={{ width: `${Math.max(2, (m.total / methodMax) * 100)}%` }} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="field-hint">No expenses in this period.</p>
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
