import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Download, Search, ChevronLeft, ChevronRight, ArrowLeftRight, X, TrendingUp, TrendingDown } from 'lucide-react';
import TransactionList from '../../../components/transactions/TransactionList';
import TransactionFormModal from '../../../components/transactions/TransactionFormModal';
import DeleteTransactionModal from '../../../components/transactions/DeleteTransactionModal';
import Alert from '../../../components/Alert';
import { useToast } from '../../../components/Toast';
import { CATEGORIES, categoryMeta, type TxType } from '../../../data/categories';
import type { BudgetAlert } from '../../../api/budgets';
import { listTransactions, exportTransactions, type Transaction, type TxFilters, type TxListResponse } from '../../../api/transactions';
import { errorMessage } from '../../../api/client';
import { PERIODS, monthKey, monthLabel, periodRange, useMoney, type PeriodKey } from '../../../utils/format';
import TypeOverview from './TypeOverview';

interface Props {
  /** Fix the list to one type (Income / Expenses pages). */
  lockedType?: TxType;
}

const PAGE_SIZE = 20;

export default function TransactionsView({ lockedType }: Props) {
  const money = useMoney();
  const [params, setParams] = useSearchParams();
  const { toast, showToast } = useToast();

  const [type, setType] = useState<TxType | ''>(lockedType ?? '');
  const [category, setCategory] = useState('');
  const [period, setPeriod] = useState<PeriodKey>('this_month');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<NonNullable<TxFilters['sort']>>('date_desc');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<TxListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [exporting, setExporting] = useState(false);

  // Reset when switching between the Transactions / Income / Expenses pages.
  useEffect(() => {
    setType(lockedType ?? '');
    setCategory('');
    setPage(1);
  }, [lockedType]);

  // "?add=1" (from the dashboard quick buttons) opens the add form straight away.
  useEffect(() => {
    if (params.get('add')) {
      setEditing(null);
      setFormOpen(true);
      params.delete('add');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  // Debounce the search box.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const range = period === 'custom' ? { from: custom.from || undefined, to: custom.to || undefined } : periodRange(period);

  const filters: TxFilters = useMemo(
    () => ({ type, category, search, sort, page, limit: PAGE_SIZE, ...range }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [type, category, search, sort, page, range.from, range.to],
  );

  useEffect(() => {
    // Ignore responses from older requests so fast filter changes never show stale results.
    let current = true;
    setLoading(true);
    setError('');
    listTransactions(filters)
      .then((r) => current && setData(r))
      .catch((err) => current && setError(errorMessage(err)))
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [filters, refreshKey]);

  const changed = (msg: string, alert?: BudgetAlert | null) => {
    if (alert) {
      const label = categoryMeta('expense', alert.category).label;
      const when = alert.month === monthKey() ? 'this month' : `in ${monthLabel(alert.month, 'long')}`;
      showToast(
        alert.status === 'over'
          ? `${msg} You're over your ${label} budget ${when}: ${money(alert.spent)} of ${money(alert.amount)}.`
          : `${msg} You've used ${alert.percent}% of your ${label} budget ${when}.`,
        'warning',
      );
    } else showToast(msg);
    setRefreshKey((k) => k + 1);
  };

  const anyFilter = !!(category || search || (!lockedType && type) || period !== 'this_month' || sort !== 'date_desc');
  const clearFilters = () => {
    if (!lockedType) setType('');
    setCategory('');
    setSearchInput('');
    setSearch('');
    setPeriod('this_month');
    setSort('date_desc');
    setPage(1);
  };

  async function onExport() {
    setExporting(true);
    try {
      await exportTransactions(filters);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  const catOptions = type ? CATEGORIES[type] : [];
  const addLabel = lockedType === 'income' ? 'Add income' : lockedType === 'expense' ? 'Add expense' : 'Add transaction';
  const periodLabel = PERIODS.find((p) => p.key === period)?.label ?? '';

  return (
    <div className="txp">
      <div className="txp__head">
        <div>
          <h2>{lockedType === 'income' ? 'Income' : lockedType === 'expense' ? 'Expenses' : 'All transactions'}</h2>
          <p>
            {lockedType === 'income'
              ? 'Everything that came in — salary, side work, gifts and more.'
              : lockedType === 'expense'
                ? 'Everything that went out, sorted into categories.'
                : 'Every income and expense in one place.'}
          </p>
        </div>
        <div className="txp__actions">
          <button className="btn btn--outline" onClick={onExport} disabled={exporting || !data?.total}>
            {exporting ? <span className="spinner" /> : <Download size={16} />} Export CSV
          </button>
          <button
            className={`btn ${lockedType === 'income' ? 'btn--blue' : 'btn--red'}`}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus size={18} /> {addLabel}
          </button>
        </div>
      </div>

      {lockedType && <TypeOverview type={lockedType} refreshKey={refreshKey} />}

      {/* Filters — one row above the list */}
      <div className="filters">
        <div className="filters__search input-wrap">
          <Search size={18} className="input-icon" />
          <input
            type="search"
            placeholder="Search description or note"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search transactions"
          />
        </div>

        {!lockedType && (
          <div className="seg" role="radiogroup" aria-label="Type">
            {(['', 'income', 'expense'] as const).map((t) => (
              <button
                key={t || 'all'}
                role="radio"
                aria-checked={type === t}
                className={`${type === t ? 'on' : ''} ${t ? `seg--${t}` : ''}`}
                onClick={() => {
                  setType(t);
                  setCategory('');
                  setPage(1);
                }}
              >
                {t === 'income' ? 'Income' : t === 'expense' ? 'Expenses' : 'All'}
              </button>
            ))}
          </div>
        )}

        <div className="input-wrap filters__select">
          <select
            aria-label="Category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            disabled={!type}
            title={type ? undefined : 'Choose Income or Expenses to filter by category'}
          >
            <option value="">All categories</option>
            {catOptions.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="input-wrap filters__select">
          <select
            aria-label="Period"
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value as PeriodKey);
              setPage(1);
            }}
          >
            {PERIODS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="input-wrap filters__select">
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="date_desc">Newest first</option>
            <option value="date_asc">Oldest first</option>
            <option value="amount_desc">Highest amount</option>
            <option value="amount_asc">Lowest amount</option>
          </select>
        </div>

        {anyFilter && (
          <button className="filters__clear" onClick={clearFilters}>
            <X size={14} /> Clear
          </button>
        )}
      </div>

      {period === 'custom' && (
        <div className="filters filters--dates">
          <label>
            From
            <input type="date" value={custom.from} max={custom.to || undefined} onChange={(e) => { setCustom((c) => ({ ...c, from: e.target.value })); setPage(1); }} />
          </label>
          <label>
            To
            <input type="date" value={custom.to} min={custom.from || undefined} onChange={(e) => { setCustom((c) => ({ ...c, to: e.target.value })); setPage(1); }} />
          </label>
        </div>
      )}

      {/* Totals for whatever is filtered */}
      {data && (
        <div className="txp__totals">
          <span className="txp__count">
            {data.total} transaction{data.total === 1 ? '' : 's'} · {periodLabel}
          </span>
          {(!lockedType || lockedType === 'income') && type !== 'expense' && (
            <span className="tot tot--income">
              <TrendingUp size={16} /> In <b>{money(data.totals.income)}</b>
            </span>
          )}
          {(!lockedType || lockedType === 'expense') && type !== 'income' && (
            <span className="tot tot--expense">
              <TrendingDown size={16} /> Out <b>{money(data.totals.expense)}</b>
            </span>
          )}
          {!lockedType && !type && (
            <span className={`tot tot--net ${data.totals.net < 0 ? 'is-neg' : ''}`}>
              Net <b>{money(data.totals.net)}</b>
            </span>
          )}
        </div>
      )}

      {error && <Alert tone="error">{error}</Alert>}

      <div className={`panel txp__list ${loading ? 'is-loading' : ''}`}>
        {loading && !data ? (
          <div className="skeleton-list" aria-label="Loading">
            {[0, 1, 2, 3].map((i) => <span key={i} />)}
          </div>
        ) : data && data.items.length ? (
          <TransactionList
            items={data.items}
            onEdit={(tx) => {
              setEditing(tx);
              setFormOpen(true);
            }}
            onDelete={setDeleting}
          />
        ) : (
          <div className="empty empty--big">
            <ArrowLeftRight size={30} />
            <p>{anyFilter ? 'No transactions match these filters.' : `No ${lockedType === 'income' ? 'income' : lockedType === 'expense' ? 'expenses' : 'transactions'} this month yet.`}</p>
            {anyFilter ? (
              <button className="btn btn--soft" onClick={clearFilters}>
                Clear filters
              </button>
            ) : (
              <button className="btn btn--soft" onClick={() => { setEditing(null); setFormOpen(true); }}>
                <Plus size={16} /> {addLabel}
              </button>
            )}
          </div>
        )}
      </div>

      {data && data.pages > 1 && (
        <nav className="pager" aria-label="Pages">
          <button className="btn btn--outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            <ChevronLeft size={16} /> Previous
          </button>
          <span>
            Page {data.page} of {data.pages}
          </span>
          <button className="btn btn--outline" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>
            Next <ChevronRight size={16} />
          </button>
        </nav>
      )}

      <TransactionFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editing={editing}
        defaultType={lockedType ?? (type || 'expense')}
        lockType={!!lockedType && !editing}
        onSaved={(_tx, message, alert) => changed(message, alert)}
      />
      <DeleteTransactionModal tx={deleting} onClose={() => setDeleting(null)} onDeleted={changed} />
      {toast}
    </div>
  );
}
