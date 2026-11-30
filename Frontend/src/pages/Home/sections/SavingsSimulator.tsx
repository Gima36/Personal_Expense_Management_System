import { useMemo, useState, type CSSProperties } from 'react';
import { PiggyBank } from 'lucide-react';
import Reveal from '../../../components/Reveal';

const fmt = (n: number) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export default function SavingsSimulator() {
  const [income, setIncome] = useState(4000);
  const [spendPct, setSpendPct] = useState(70);
  const [cutPct, setCutPct] = useState(10);

  const r = useMemo(() => {
    const spend = (income * spendPct) / 100;
    const newSpend = spend * (1 - cutPct / 100);
    const savedMonthly = income - newSpend;
    const extra = spend - newSpend;
    return {
      spend: newSpend,
      savedMonthly,
      savedYearly: savedMonthly * 12,
      extraYearly: extra * 12,
      outShare: (newSpend / income) * 100,
    };
  }, [income, spendPct, cutPct]);

  return (
    <section className="section sim" id="simulator">
      <div className="container sim__inner">
        <Reveal className="sim__copy">
          <span className="eyebrow">Try it now</span>
          <h2>
            What if you spent just a <span className="grad-text">little less?</span>
          </h2>
          <p>
            Drag the sliders to see how small changes in spending turn into real savings over a year. This is the
            kind of insight MoneyMate gives you every day.
          </p>
        </Reveal>

        <Reveal className="sim__card" delay={120}>
          <div className="field">
            <div className="field__top">
              <label htmlFor="sim-income">Monthly income</label>
              <output className="tone-blue">{fmt(income)}</output>
            </div>
            <input
              id="sim-income"
              type="range"
              min={500}
              max={15000}
              step={100}
              value={income}
              onChange={(e) => setIncome(+e.target.value)}
              className="range range--blue"
              style={{ '--p': `${((income - 500) / 14500) * 100}%` } as CSSProperties}
            />
          </div>

          <div className="field">
            <div className="field__top">
              <label htmlFor="sim-spend">Currently spending</label>
              <output className="tone-red">{spendPct}% of income</output>
            </div>
            <input
              id="sim-spend"
              type="range"
              min={10}
              max={100}
              value={spendPct}
              onChange={(e) => setSpendPct(+e.target.value)}
              className="range range--red"
              style={{ '--p': `${((spendPct - 10) / 90) * 100}%` } as CSSProperties}
            />
          </div>

          <div className="field">
            <div className="field__top">
              <label htmlFor="sim-cut">Cut spending by</label>
              <output className="tone-grad">{cutPct}%</output>
            </div>
            <input
              id="sim-cut"
              type="range"
              min={0}
              max={40}
              value={cutPct}
              onChange={(e) => setCutPct(+e.target.value)}
              className="range range--grad"
              style={{ '--p': `${(cutPct / 40) * 100}%` } as CSSProperties}
            />
          </div>

          <div className="sim__split" aria-hidden="true">
            <div className="sim__out" style={{ width: `${r.outShare}%` }} />
            <div className="sim__in" />
          </div>
          <div className="sim__splitlabels">
            <span className="tone-red">Spend {fmt(r.spend)}/mo</span>
            <span className="tone-blue">Keep {fmt(r.savedMonthly)}/mo</span>
          </div>

          <div className="sim__result">
            <PiggyBank size={36} />
            <div>
              <small>You could save in a year</small>
              <strong>{fmt(r.savedYearly)}</strong>
              {r.extraYearly > 0 && <em>That's {fmt(r.extraYearly)} more than today.</em>}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
