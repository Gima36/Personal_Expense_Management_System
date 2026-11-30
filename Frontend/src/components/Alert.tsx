import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

interface Props {
  tone: 'error' | 'success' | 'info';
  children: ReactNode;
}

export default function Alert({ tone, children }: Props) {
  const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info;
  return (
    <div className={`alert alert--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon size={18} />
      <div>{children}</div>
    </div>
  );
}

/** Shown only in development when the backend has no email/SMS provider configured. */
export function DevCodeNotice({ code }: { code?: string }) {
  if (!code) return null;
  return (
    <Alert tone="info">
      <strong>Developer mode:</strong> email/SMS sending isn't set up on the server yet, so here is your code:{' '}
      <code className="dev-code">{code}</code>
    </Alert>
  );
}
