import {
  Wallet,
  Tags,
  Target,
  PiggyBank,
  FileBarChart2,
  LayoutDashboard,
  type LucideIcon,
} from 'lucide-react';
import Reveal from '../../../components/Reveal';

interface Feature {
  icon: LucideIcon;
  title: string;
  text: string;
  tone: 'red' | 'blue';
}

const features: Feature[] = [
  {
    icon: Wallet,
    title: 'Income & expense tracking',
    text: 'Log money in and money out in seconds. Every transaction is stored safely and searchable by date, amount or note.',
    tone: 'blue',
  },
  {
    icon: Tags,
    title: 'Smart categorisation',
    text: 'Food, rent, transport, fun — sort spending into clear categories (or create your own) to see what really drives your costs.',
    tone: 'red',
  },
  {
    icon: Target,
    title: 'Budgets that warn you',
    text: 'Set monthly limits per category. MoneyMate turns red before you overspend, not after.',
    tone: 'red',
  },
  {
    icon: PiggyBank,
    title: 'Savings goals',
    text: 'Name a goal, pick a date, and watch the blue progress bar fill up as you put money aside.',
    tone: 'blue',
  },
  {
    icon: FileBarChart2,
    title: 'Financial reports',
    text: 'Monthly and yearly summaries, category breakdowns and trends you can export and share.',
    tone: 'blue',
  },
  {
    icon: LayoutDashboard,
    title: 'Interactive dashboards',
    text: 'Live charts that respond as you add data. Hover, filter and drill down into any month.',
    tone: 'red',
  },
];

export default function Features() {
  return (
    <section className="section features" id="features">
      <div className="container">
        <Reveal className="section__head">
          <span className="eyebrow">Features</span>
          <h2>
            Everything your wallet wishes
            <br /> it could tell you.
          </h2>
          <p>Six tools that work together, so managing money feels less like accounting and more like clarity.</p>
        </Reveal>

        <div className="features__grid">
          {features.map((f, i) => (
            <Reveal key={f.title} delay={i * 80} className={`feature feature--${f.tone}`}>
              <span className="feature__icon">
                <f.icon size={24} />
              </span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
              <span className="feature__num">0{i + 1}</span>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
