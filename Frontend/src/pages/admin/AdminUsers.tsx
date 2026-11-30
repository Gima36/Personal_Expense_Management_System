import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, ChevronLeft, ChevronRight, Users, ChevronRight as Open } from 'lucide-react';
import Alert from '../../components/Alert';
import Avatar from '../../components/Avatar';
import { useToast } from '../../components/Toast';
import { listAdminUsers, type AdminUser, type UserQuery } from '../../api/admin';
import { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { RoleBadge, StatusBadge, fullName, shortDate } from './adminShared';
import UserPanel from './UserPanel';

export default function AdminUsers() {
  const { user: me } = useAuth();
  const { toast, showToast } = useToast();
  const [params, setParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState('');
  const [q, setQ] = useState<UserQuery>({ search: '', role: '', status: '', sort: 'newest', page: 1 });
  const [data, setData] = useState<{ items: AdminUser[]; total: number; page: number; pages: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const openId = params.get('open');

  useEffect(() => {
    const t = setTimeout(() => setQ((x) => ({ ...x, search: searchInput.trim(), page: 1 })), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    listAdminUsers(q)
      .then((r) => current && setData(r))
      .catch((e) => current && setError(errorMessage(e)))
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [q, refreshKey]);

  const open = (id: string | null) => {
    if (id) params.set('open', id);
    else params.delete('open');
    setParams(params, { replace: true });
  };

  const set = <K extends keyof UserQuery>(k: K, v: UserQuery[K]) => setQ((x) => ({ ...x, [k]: v, page: 1 }));

  return (
    <div className="apage">
      <div className="txp__head">
        <div>
          <h2>Users</h2>
          <p>{data ? `${data.total} account${data.total === 1 ? '' : 's'}` : 'Everyone with a MoneyMate account'}. Select a user to manage them.</p>
        </div>
      </div>

      <div className="filters">
        <div className="filters__search input-wrap">
          <Search size={18} className="input-icon" />
          <input type="search" placeholder="Search name, email or phone" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} aria-label="Search users" />
        </div>
        <div className="input-wrap filters__select">
          <select aria-label="Role" value={q.role} onChange={(e) => set('role', e.target.value as UserQuery['role'])}>
            <option value="">All roles</option>
            <option value="admin">Admins</option>
            <option value="user">Users</option>
          </select>
        </div>
        <div className="input-wrap filters__select">
          <select aria-label="Status" value={q.status} onChange={(e) => set('status', e.target.value as UserQuery['status'])}>
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
        <div className="input-wrap filters__select">
          <select aria-label="Sort" value={q.sort} onChange={(e) => set('sort', e.target.value as UserQuery['sort'])}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name A–Z</option>
            <option value="last_login">Recently active</option>
          </select>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <div className={`panel autable ${loading ? 'is-loading' : ''}`}>
        {data && data.items.length === 0 ? (
          <div className="empty empty--big">
            <Users size={28} />
            <p>No users match these filters.</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Status</th>
                <th className="autable__num">Transactions</th>
                <th>Joined</th>
                <th>Last login</th>
                <th aria-label="Open" />
              </tr>
            </thead>
            <tbody>
              {(data?.items ?? []).map((u) => (
                <tr key={u.id} onClick={() => open(u.id)} className={u.status === 'suspended' ? 'is-suspended' : ''}>
                  <td>
                    <button className="autable__user" onClick={(e) => { e.stopPropagation(); open(u.id); }}>
                      <Avatar user={u} size={36} />
                      <span>
                        <strong>{fullName(u)} {u.id === me?.id && <em>(you)</em>}</strong>
                        <small>{u.email}</small>
                      </span>
                    </button>
                  </td>
                  <td data-label="Role"><RoleBadge role={u.role} /></td>
                  <td data-label="Status"><StatusBadge status={u.status} /></td>
                  <td data-label="Transactions" className="autable__num">{u.transactionCount ?? 0}</td>
                  <td data-label="Joined">{shortDate(u.createdAt)}</td>
                  <td data-label="Last login">{shortDate(u.lastLoginAt)}</td>
                  <td className="autable__go"><Open size={18} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {data && data.pages > 1 && (
        <nav className="pager" aria-label="Pages">
          <button className="btn btn--outline" disabled={q.page! <= 1} onClick={() => setQ((x) => ({ ...x, page: x.page! - 1 }))}>
            <ChevronLeft size={16} /> Previous
          </button>
          <span>Page {data.page} of {data.pages}</span>
          <button className="btn btn--outline" disabled={q.page! >= data.pages} onClick={() => setQ((x) => ({ ...x, page: x.page! + 1 }))}>
            Next <ChevronRight size={16} />
          </button>
        </nav>
      )}

      <UserPanel
        userId={openId}
        onClose={() => open(null)}
        onChanged={(m) => {
          showToast(m);
          setRefreshKey((k) => k + 1);
        }}
      />
      {toast}
    </div>
  );
}
