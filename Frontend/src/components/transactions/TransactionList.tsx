import { Pencil, Trash2, Repeat } from 'lucide-react';
import { categoryMeta, paymentLabel } from '../../data/categories';
import type { Transaction } from '../../api/transactions';
import { dayLabel, useMoney } from '../../utils/format';

interface Props {
  items: Transaction[];
  onEdit?: (tx: Transaction) => void;
  onDelete?: (tx: Transaction) => void;
  /** Compact rows without actions or day headers (dashboard). */
  compact?: boolean;
}

export function TxRow({ tx, onEdit, onDelete, compact }: { tx: Transaction } & Omit<Props, 'items'>) {
  const money = useMoney();
  const cat = categoryMeta(tx.type, tx.category);
  const sign = tx.type === 'income' ? '+' : '−';
  return (
    <li className={`tx-row tx-row--${tx.type}`}>
      <span className="tx-row__icon" aria-hidden="true">
        <cat.icon size={18} />
      </span>
      <div className="tx-row__main">
        <strong title={tx.title}>
          {tx.title}
          {tx.recurringId && (
            <span className="tx-row__rec" title="From a regular payment" aria-label="From a regular payment">
              <Repeat size={13} />
            </span>
          )}
        </strong>
        <small>
          {cat.label}
          {compact ? ` · ${dayLabel(tx.date)}` : ` · ${paymentLabel(tx.paymentMethod)}`}
          {!compact && tx.note && <span className="tx-row__note"> · {tx.note}</span>}
        </small>
      </div>
      <span className="tx-row__amount">
        <span className="sr-only">{tx.type === 'income' ? 'Income' : 'Expense'} </span>
        {sign}
        {money(tx.amount)}
      </span>
      {!compact && (onEdit || onDelete) && (
        <span className="tx-row__actions">
          {onEdit && (
            <button className="icon-action" onClick={() => onEdit(tx)} aria-label={`Edit ${tx.title}`} title="Edit">
              <Pencil size={16} />
            </button>
          )}
          {onDelete && (
            <button className="icon-action icon-action--danger" onClick={() => onDelete(tx)} aria-label={`Delete ${tx.title}`} title="Delete">
              <Trash2 size={16} />
            </button>
          )}
        </span>
      )}
    </li>
  );
}

/** Transactions grouped under day headings ("Today", "Yesterday", "Mon, 3 Nov"…). */
export default function TransactionList({ items, onEdit, onDelete, compact }: Props) {
  if (compact) {
    return (
      <ul className="tx-list tx-list--compact">
        {items.map((tx) => (
          <TxRow key={tx.id} tx={tx} compact />
        ))}
      </ul>
    );
  }

  const groups: { day: string; items: Transaction[] }[] = [];
  for (const tx of items) {
    const last = groups[groups.length - 1];
    if (last && last.day === tx.date) last.items.push(tx);
    else groups.push({ day: tx.date, items: [tx] });
  }

  return (
    <div className="tx-groups">
      {groups.map((g) => (
        <section key={g.day} className="tx-group">
          <h4>{dayLabel(g.day)}</h4>
          <ul className="tx-list">
            {g.items.map((tx) => (
              <TxRow key={tx.id} tx={tx} onEdit={onEdit} onDelete={onDelete} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
