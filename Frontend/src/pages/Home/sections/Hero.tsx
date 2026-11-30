import { Link } from 'react-router-dom';
import { ArrowRight, PlayCircle, ShieldCheck, Sparkles } from 'lucide-react';
import DashboardPreview from './DashboardPreview';

export default function Hero() {
  return (
    <section className="hero" id="top">
      <div className="hero__bg" aria-hidden="true">
        <div className="blob blob--red" />
        <div className="blob blob--blue" />
        <div className="hero__grid" />
      </div>

      <div className="container hero__inner">
        <div className="hero__copy">
          <span className="eyebrow eyebrow--dark">
            <Sparkles size={14} /> Your personal finance co-pilot
          </span>
          <h1>
            Make every dollar
            <br />
            <span className="grad-text">know its place.</span>
          </h1>
          <p className="hero__lead">
            MoneyMate tracks your income, expenses, budgets and savings in one calm, colourful dashboard —
            so you always know where your money came from and where it went.
          </p>

          <div className="hero__ctas">
            <Link to="/register" className="btn btn--red btn--lg">
              Start tracking free <ArrowRight size={18} />
            </Link>
            <a href="#how" className="btn btn--glass btn--lg">
              <PlayCircle size={18} /> See how it works
            </a>
          </div>

          <ul className="hero__trust">
            <li>
              <ShieldCheck size={16} /> Your data stays private
            </li>
            <li>
              <span className="dot dot--blue" /> Free forever plan
            </li>
            <li>
              <span className="dot dot--red" /> No card needed
            </li>
          </ul>
        </div>

        <div className="hero__visual">
          <DashboardPreview />
        </div>
      </div>

      <svg className="hero__wave" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0,64 C240,128 480,0 720,48 C960,96 1200,16 1440,64 L1440,120 L0,120 Z" />
      </svg>
    </section>
  );
}
