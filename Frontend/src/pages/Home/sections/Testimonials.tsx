import { Quote } from 'lucide-react';
import Reveal from '../../../components/Reveal';

const quotes = [
  {
    text: 'The red and blue split is genius. One look at my dashboard and I know whether I had a good month.',
    name: 'Nadia R.',
    role: 'University student',
    tone: 'blue',
  },
  {
    text: 'Budgets that warn me before I overspend saved me from my own food-delivery habit.',
    name: 'Kevin P.',
    role: 'Software engineer',
    tone: 'red',
  },
  {
    text: 'I finally hit my travel savings goal. Watching that bar fill up was weirdly motivating.',
    name: 'Amaya S.',
    role: 'Graphic designer',
    tone: 'blue',
  },
] as const;

export default function Testimonials() {
  return (
    <section className="section quotes" id="reviews">
      <div className="container">
        <Reveal className="section__head">
          <span className="eyebrow">Loved by early users</span>
          <h2>Money talk that feels good.</h2>
        </Reveal>
        <div className="quotes__grid">
          {quotes.map((q, i) => (
            <Reveal key={q.name} delay={i * 100} className={`quote quote--${q.tone}`}>
              <Quote size={28} className="quote__mark" />
              <p>{q.text}</p>
              <div className="quote__who">
                <span className="quote__avatar">{q.name[0]}</span>
                <div>
                  <strong>{q.name}</strong>
                  <small>{q.role}</small>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
