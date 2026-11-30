import { TrendingUp, TrendingDown, Check, AlertTriangle } from 'lucide-react';
import Reveal from '../../../components/Reveal';

export default function ColorStory() {
  return (
    <section className="section color-story" id="color-story">
      <div className="container">
        <Reveal className="section__head">
          <span className="eyebrow">The MoneyMate colour language</span>
          <h2>
            Two colours. <span className="grad-text">One honest story.</span>
          </h2>
          <p>You shouldn't need to read a table to know how you're doing. In MoneyMate, colour does the talking.</p>
        </Reveal>

        <div className="split">
          <Reveal className="split__card split__card--blue">
            <span className="split__badge">
              <TrendingUp size={18} /> Blue means money in
            </span>
            <h3>Calm, steady, growing.</h3>
            <ul>
              <li><Check size={16} /> Salary, freelance &amp; other income</li>
              <li><Check size={16} /> Savings goals &amp; progress</li>
              <li><Check size={16} /> Budgets with room to spare</li>
            </ul>
            <div className="split__amount">+ $5,240.00</div>
          </Reveal>

          <div className="split__divider" aria-hidden="true">
            <span>vs</span>
          </div>

          <Reveal className="split__card split__card--red" delay={120}>
            <span className="split__badge">
              <TrendingDown size={18} /> Red means money out
            </span>
            <h3>Clear, alert, in control.</h3>
            <ul>
              <li><AlertTriangle size={16} /> Every expense &amp; bill</li>
              <li><AlertTriangle size={16} /> Budgets close to their limit</li>
              <li><AlertTriangle size={16} /> Unusual spending spikes</li>
            </ul>
            <div className="split__amount">− $3,118.40</div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
