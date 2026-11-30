import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, TrendingUp, TrendingDown, PiggyBank } from 'lucide-react';
import Logo from '../../components/Logo';
import './Auth.css';

interface Props {
  title: string;
  subtitle: ReactNode;
  children: ReactNode;
  side?: 'login' | 'register' | 'reset';
}

const sideCopy = {
  login: {
    heading: 'Welcome back to calmer money.',
    text: 'Your income, spending and savings are right where you left them.',
  },
  register: {
    heading: 'Start your money story today.',
    text: 'Blue for what comes in, red for what goes out — and a clear picture of both.',
  },
  reset: {
    heading: "Locked out? We've got you.",
    text: "We'll send a one-time code to your email or phone so you can set a new password.",
  },
};

export default function AuthLayout({ title, subtitle, children, side = 'login' }: Props) {
  const copy = sideCopy[side];
  useEffect(() => {
    document.title = `${title} · MoneyMate`;
  }, [title]);
  return (
    <div className="auth">
      <aside className="auth__side" aria-hidden="true">
        <div className="auth__blob auth__blob--red" />
        <div className="auth__blob auth__blob--blue" />
        <div className="auth__side-inner">
          <Logo light />
          <div className="auth__pitch">
            <h2>{copy.heading}</h2>
            <p>{copy.text}</p>
          </div>

          <div className="auth__cards">
            <div className="auth-card auth-card--in">
              <TrendingUp size={18} />
              <div>
                <small>Income this month</small>
                <strong>+$5,240</strong>
              </div>
            </div>
            <div className="auth-card auth-card--out">
              <TrendingDown size={18} />
              <div>
                <small>Expenses this month</small>
                <strong>−$3,118</strong>
              </div>
            </div>
            <div className="auth-card auth-card--goal">
              <PiggyBank size={18} />
              <div>
                <small>Holiday fund</small>
                <div className="auth-card__bar">
                  <span />
                </div>
              </div>
            </div>
          </div>
          <p className="auth__sample">Sample figures for illustration</p>
        </div>
      </aside>

      <main className="auth__main">
        <div className="auth__top">
          <span className="auth__mobile-logo">
            <Logo />
          </span>
          <Link to="/" className="auth__back">
            <ArrowLeft size={16} /> Back to home
          </Link>
        </div>
        <div className="auth__form-wrap">
          <h1>{title}</h1>
          <p className="auth__subtitle">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
