import { ArrowDownRight, ArrowUpRight, ShoppingBag, Briefcase, Coffee } from 'lucide-react';
import { useCountUp } from '../../../hooks/useInView';

const categories = [
  { name: 'Housing', pct: 34, color: '#2F6BFF' },
  { name: 'Food', pct: 22, color: '#EF233C' },
  { name: 'Transport', pct: 16, color: '#8FB2FF' },
  { name: 'Shopping', pct: 15, color: '#FF8E9B' },
  { name: 'Other', pct: 13, color: '#1D3F9A' },
];

const months = [
  { m: 'Jun', inc: 70, exp: 52 },
  { m: 'Jul', inc: 74, exp: 61 },
  { m: 'Aug', inc: 72, exp: 48 },
  { m: 'Sep', inc: 80, exp: 57 },
  { m: 'Oct', inc: 78, exp: 50 },
  { m: 'Nov', inc: 88, exp: 54 },
];

function Donut() {
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg viewBox="0 0 140 140" className="donut" aria-hidden="true">
      <circle cx="70" cy="70" r={r} fill="none" stroke="#eef2fb" strokeWidth="16" />
      {categories.map((cat, i) => {
        const len = (cat.pct / 100) * c;
        const el = (
          <circle
            key={cat.name}
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke={cat.color}
            strokeWidth="16"
            strokeDasharray={`${len - 3} ${c - len + 3}`}
            strokeDashoffset={-offset}
            transform="rotate(-90 70 70)"
            className="donut__seg"
            style={{ animationDelay: `${0.4 + i * 0.12}s` }}
          />
        );
        offset += len;
        return el;
      })}
    </svg>
  );
}

export default function DashboardPreview() {
  const balance = useCountUp(12480.55, true, 2000);

  return (
    <div className="preview" aria-label="Preview of the MoneyMate dashboard">
      <div className="preview__window">
        <div className="preview__bar">
          <span />
          <span />
          <span />
          <em>moneymate.app/dashboard</em>
        </div>

        <div className="preview__grid">
          <div className="pcard pcard--balance">
            <p className="pcard__label">Total balance</p>
            <p className="pcard__big">
              ${balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <div className="pcard__split">
              <span className="pill pill--blue">
                <ArrowUpRight size={14} /> Income $5,240
              </span>
              <span className="pill pill--red">
                <ArrowDownRight size={14} /> Spent $3,118
              </span>
            </div>
          </div>

          <div className="pcard pcard--donut">
            <p className="pcard__label">Spending by category</p>
            <div className="donut__wrap">
              <Donut />
              <div className="donut__center">
                <strong>$3.1k</strong>
                <small>this month</small>
              </div>
            </div>
            <ul className="legend">
              {categories.slice(0, 4).map((c) => (
                <li key={c.name}>
                  <i style={{ background: c.color }} />
                  {c.name}
                </li>
              ))}
            </ul>
          </div>

          <div className="pcard pcard--bars">
            <div className="pcard__row">
              <p className="pcard__label">Income vs expenses</p>
              <div className="mini-legend">
                <span><i className="dot dot--blue" />In</span>
                <span><i className="dot dot--red" />Out</span>
              </div>
            </div>
            <div className="bars">
              {months.map((mo, i) => (
                <div className="bars__col" key={mo.m}>
                  <div className="bars__pair">
                    <span
                      className="bars__bar bars__bar--blue"
                      style={{ height: `${mo.inc}%`, animationDelay: `${0.5 + i * 0.08}s` }}
                    />
                    <span
                      className="bars__bar bars__bar--red"
                      style={{ height: `${mo.exp}%`, animationDelay: `${0.55 + i * 0.08}s` }}
                    />
                  </div>
                  <small>{mo.m}</small>
                </div>
              ))}
            </div>
          </div>

          <div className="pcard pcard--budget">
            <p className="pcard__label">Food budget</p>
            <div className="budget">
              <div className="budget__track">
                <div className="budget__fill" />
              </div>
              <div className="pcard__row">
                <small>$462 of $600</small>
                <small className="budget__left">$138 left</small>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* floating transaction chips */}
      <div className="chip chip--in chip--1">
        <span className="chip__icon"><Briefcase size={16} /></span>
        <div>
          <strong>Salary</strong>
          <small>Today</small>
        </div>
        <b>+$2,400</b>
      </div>
      <div className="chip chip--out chip--2">
        <span className="chip__icon"><ShoppingBag size={16} /></span>
        <div>
          <strong>Groceries</strong>
          <small>2 min ago</small>
        </div>
        <b>−$45.20</b>
      </div>
      <div className="chip chip--out chip--3">
        <span className="chip__icon"><Coffee size={16} /></span>
        <div>
          <strong>Coffee</strong>
          <small>Food &amp; Drinks</small>
        </div>
        <b>−$4.50</b>
      </div>
    </div>
  );
}
