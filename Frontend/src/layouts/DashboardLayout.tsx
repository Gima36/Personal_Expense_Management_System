import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronsLeft, LogOut, Menu, X } from 'lucide-react';
import NotificationBell, { useUnreadCount } from '../components/notifications/NotificationBell';
import Logo from '../components/Logo';
import Avatar from '../components/Avatar';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { accountGroup, adminGroup, allNavItems, navGroups } from './navigation';
import './Dashboard.css';

const COLLAPSE_KEY = 'moneymate_sidebar_collapsed';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const notifications = useUnreadCount();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  // Close the mobile drawer whenever the page changes.
  useEffect(() => setMobileOpen(false), [location.pathname]);

  const current = allNavItems.find((i) => location.pathname.startsWith(i.to));
  useEffect(() => {
    document.title = `${current?.label ?? 'Dashboard'} · MoneyMate`;
  }, [current]);

  if (!user) return null;

  const doLogout = () => {
    logout();
    navigate('/login', { replace: true, state: { message: "You've been logged out. See you soon!" } });
  };

  return (
    <div className={`app ${collapsed ? 'app--collapsed' : ''} ${mobileOpen ? 'app--drawer' : ''}`}>
      <aside className="sidebar" aria-label="Sidebar">
        <div className="sidebar__head">
          <Logo light to={user.role === 'admin' ? '/admin' : '/dashboard'} compact={collapsed} />
          <button className="sidebar__close" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <X size={22} />
          </button>
        </div>

        <nav className="sidebar__nav">
          {(user.role === 'admin' ? [adminGroup, accountGroup] : navGroups).map((group) => (
            <div className="sidebar__group" key={group.title}>
              <p className="sidebar__title">{group.title}</p>
              <ul>
                {group.items.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/admin'}
                      className={({ isActive }) =>
                        `sidebar__link ${item.tone ? `sidebar__link--${item.tone}` : ''} ${isActive ? 'is-active' : ''}`
                      }
                      title={collapsed ? item.label : undefined}
                    >
                      <item.icon size={20} />
                      <span>{item.label}</span>
                      {item.to === '/notifications' && notifications.unread > 0 && (
                        <em className="sidebar__count" aria-label={`${notifications.unread} unread`}>
                          {notifications.unread > 99 ? '99+' : notifications.unread}
                        </em>
                      )}
                    </NavLink>
                  </li>
                ))}
                {group.title === 'Account' && (
                  <li>
                    <button
                      className="sidebar__link sidebar__link--logout"
                      onClick={() => setConfirmLogout(true)}
                      title={collapsed ? 'Logout' : undefined}
                    >
                      <LogOut size={20} />
                      <span>Logout</span>
                    </button>
                  </li>
                )}
              </ul>
            </div>
          ))}
        </nav>

        <div className="sidebar__foot">
          <Link to="/profile" className="sidebar__me" title={collapsed ? 'My Profile' : undefined}>
            <Avatar user={user} size={38} />
            <span className="sidebar__me-text">
              <strong>
                {user.firstName} {user.lastName}
              </strong>
              <small>{user.email}</small>
            </span>
          </Link>
          <button
            className="sidebar__collapse"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <ChevronsLeft size={18} />
          </button>
        </div>
      </aside>

      <div className="app__scrim" onClick={() => setMobileOpen(false)} aria-hidden="true" />

      <div className="app__main">
        <header className="topbar">
          <button className="topbar__menu" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu size={22} />
          </button>
          <div className="topbar__title">
            <h1>{current?.label ?? 'Dashboard'}</h1>
          </div>
          <div className="topbar__actions">
            <NotificationBell {...notifications} />
            <Link to="/profile" className="topbar__me">
              <Avatar user={user} size={38} />
              <span className="topbar__me-name">{user.firstName}</span>
            </Link>
          </div>
        </header>

        <main className="app__content">
          <Outlet />
        </main>
      </div>

      <Modal open={confirmLogout} title="Log out?" onClose={() => setConfirmLogout(false)}>
        <p className="modal__text">You'll need to log in again to see your dashboard.</p>
        <div className="modal__actions">
          <button className="btn btn--outline" onClick={() => setConfirmLogout(false)}>
            Stay
          </button>
          <button className="btn btn--red" onClick={doLogout}>
            <LogOut size={16} /> Log out
          </button>
        </div>
      </Modal>
    </div>
  );
}
