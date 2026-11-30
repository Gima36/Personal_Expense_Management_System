import { UserPlus, Receipt, LineChart } from 'lucide-react';
import Reveal from '../../../components/Reveal';

const steps = [
  {
    icon: UserPlus,
    title: 'Create your account',
    text: 'Sign up in under a minute and set your currency and starting balance.',
  },
  {
    icon: Receipt,
    title: 'Add income & expenses',
    text: 'Log transactions as they happen and tag them with a category. Set budgets for the ones that matter.',
  },
  {
    icon: LineChart,
    title: 'Watch the picture form',
    text: 'Your dashboard and reports update instantly, showing trends, budgets and savings at a glance.',
  },
];

export default function HowItWorks() {
  return (
    <section className="section how" id="how">
      <div className="container">
        <Reveal className="section__head section__head--light">
          <span className="eyebrow eyebrow--dark">How it works</span>
          <h2>From chaos to clarity in three steps.</h2>
        </Reveal>

        <ol className="steps">
          {steps.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 140} className="step">
              <div className="step__icon">
                <s.icon size={26} />
                <span className="step__n">{i + 1}</span>
              </div>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
