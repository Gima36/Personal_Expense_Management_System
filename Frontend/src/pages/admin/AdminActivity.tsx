import { useEffect, useState } from 'react';
import { ChevronDown, ScrollText } from 'lucide-react';
import Alert from '../../components/Alert';
import { listAdminLogs, type AdminLogEntry } from '../../api/admin';
import { errorMessage } from '../../api/client';
import { LogLine } from './adminShared';

export default function AdminActivity() {
  const [items, setItems] = useState<AdminLogEntry[] | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    listAdminLogs(1)
      .then((r) => {
        setItems(r.items);
        setPages(r.pages);
        setTotal(r.total);
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  async function more() {
    try {
      const r = await listAdminLogs(page + 1);
      setItems((x) => [...(x ?? []), ...r.items]);
      setPage(page + 1);
      setPages(r.pages);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="apage apage--narrow">
      <div className="txp__head">
        <div>
          <h2>Activity log</h2>
          <p>Every action taken by an administrator{total ? ` (${total})` : ''}. Entries can't be edited or removed.</p>
        </div>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      <section className="panel">
        {!items ? (
          <div className="skeleton-list">{[0, 1, 2].map((i) => <span key={i} />)}</div>
        ) : items.length === 0 ? (
          <div className="empty empty--big">
            <ScrollText size={28} />
            <p>No admin actions yet.</p>
          </div>
        ) : (
          <>
            <ul className="aloglist">{items.map((l) => <LogLine key={l.id} l={l} />)}</ul>
            {page < pages && (
              <button className="btn btn--outline npage__more" onClick={more}>
                <ChevronDown size={16} /> Show older
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
