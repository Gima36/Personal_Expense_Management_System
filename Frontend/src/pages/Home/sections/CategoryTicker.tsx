const items = [
  { label: 'Salary', type: 'in' },
  { label: 'Groceries', type: 'out' },
  { label: 'Freelance', type: 'in' },
  { label: 'Rent', type: 'out' },
  { label: 'Savings goal', type: 'in' },
  { label: 'Transport', type: 'out' },
  { label: 'Dividends', type: 'in' },
  { label: 'Dining out', type: 'out' },
  { label: 'Bonus', type: 'in' },
  { label: 'Utilities', type: 'out' },
  { label: 'Side hustle', type: 'in' },
  { label: 'Subscriptions', type: 'out' },
] as const;

export default function CategoryTicker() {
  const row = [...items, ...items];
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker__track">
        {row.map((it, i) => (
          <span key={i} className={`ticker__item ticker__item--${it.type}`}>
            <i>{it.type === 'in' ? '+' : '−'}</i>
            {it.label}
          </span>
        ))}
      </div>
    </div>
  );
}
