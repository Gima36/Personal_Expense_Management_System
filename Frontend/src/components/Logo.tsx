import { Link } from 'react-router-dom';

interface LogoProps {
  light?: boolean;
  to?: string;
  compact?: boolean;
}

export default function Logo({ light = false, to = '/', compact = false }: LogoProps) {
  return (
    <Link to={to} className={`logo ${light ? 'logo--light' : ''}`} aria-label="MoneyMate home">
      <span className="logo__mark" aria-hidden="true">
        <svg viewBox="0 0 64 64" width="36" height="36">
          <defs>
            <linearGradient id="logo-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#EF233C" />
              <stop offset="1" stopColor="#2F6BFF" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill="url(#logo-grad)" />
          <path
            d="M16 44V22l16 14 16-14v22"
            fill="none"
            stroke="#fff"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {!compact && (
        <span className="logo__text">
          Money<span>Mate</span>
        </span>
      )}
    </Link>
  );
}
