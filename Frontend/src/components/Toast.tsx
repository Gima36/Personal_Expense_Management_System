import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

type Tone = 'success' | 'warning';

/** Small toast: const { toast, showToast } = useToast(); render {toast}. */
export function useToast() {
  const [msg, setMsg] = useState<{ text: string; tone: Tone; id: number } | null>(null);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), msg.tone === 'warning' ? 6000 : 3000);
    return () => clearTimeout(t);
  }, [msg]);

  const showToast = useCallback((text: string, tone: Tone = 'success') => setMsg({ text, tone, id: Date.now() }), []);

  const toast = msg ? (
    <div className={`toast toast--${msg.tone}`} role={msg.tone === 'warning' ? 'alert' : 'status'} key={msg.id}>
      {msg.tone === 'warning' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />} {msg.text}
      {msg.tone === 'warning' && (
        <button className="toast__close" onClick={() => setMsg(null)} aria-label="Dismiss">
          ×
        </button>
      )}
    </div>
  ) : null;

  return { toast, showToast };
}
