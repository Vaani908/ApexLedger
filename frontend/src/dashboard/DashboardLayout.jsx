import { Suspense, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { fetchAlerts, markSeen } from '../alerts/alertsSlice.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { showDate } from '../shared/format.js';
import PageStyle from '../shared/PageStyle.jsx';
import { useToast } from '../shared/ToastContext.jsx';
import { fetchTransactions } from '../transactions/transactionsSlice.js';
import css from './dashboard.css?inline';

const NAV = [
  { to: '/dashboard', label: 'Overview' },
  { to: '/transactions', label: 'Transactions' },
  { to: '/budgets', label: 'Budgets' },
  { to: '/goals', label: 'Goals' },
  { to: '/groups', label: 'Groups' },
  { to: '/insights', label: 'Insights' },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const toast = useToast();
  const { items: alerts, seen } = useSelector((s) => s.alerts);
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);

  useEffect(() => {
    dispatch(fetchAlerts());
  }, [dispatch, pathname]);

  const initials = `${user?.firstName?.[0] || ''}${user?.lastName?.[0] || ''}`.toUpperCase() || 'U';
  const unseen = Math.max(0, alerts.length - seen);

  const toggleBell = () => {
    setMenuOpen(false);
    setBellOpen((open) => !open);
    dispatch(markSeen());
  };

  const resetDemo = async () => {
    setMenuOpen(false);
    try {
      await api.resetDemo();
      await dispatch(fetchTransactions());
      dispatch(fetchAlerts());
      toast.success('Demo data reset');
    } catch (error) {
      toast.error(error.message);
    }
  };

  const signOut = () => logout();

  return (
    <>
      <PageStyle css={css} />
      <div className="glow-field">
        <div className="blob b1" />
        <div className="blob b2" />
        <div className="blob b3" />
      </div>

      <header>
        <div className="shell">
          <nav className="navbar">
            <Link className="brand" to="/">
              <span className="mark" />
              ApexLedger
            </Link>
            <div className="navlinks">
              {NAV.map((item) => (
                <button
                  key={item.to}
                  type="button"
                  className={pathname === item.to || (item.to === '/groups' && pathname.startsWith('/groups')) ? 'active' : ''}
                  onClick={() => navigate(item.to)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="nav-right">
              <Link className="vault-nav-link" to="/receipts">Receipt Vault</Link>
              <Link className="vault-nav-link" to="/bills-subscriptions">Bills &amp; Subscriptions</Link>
              <Link className="vault-nav-link" to="/financial-news">Financial News</Link>
              <Link className="vault-nav-link" to="/reports">Reports</Link>

              <div className="ax-bell">
                <button type="button" className="ax-icon-btn" aria-label={`Alerts (${unseen} new)`} onClick={toggleBell}>
                  &#128276;
                  {unseen > 0 && <span className="ax-badge">{unseen}</span>}
                </button>
                {bellOpen && (
                  <div className="ax-bell-menu" role="region" aria-label="Alerts">
                    {alerts.length === 0 && <p>No alerts yet.</p>}
                    {alerts.slice(0, 8).map((a) => (
                      <p key={a.id}>
                        {a.message}
                        <small>{showDate(a.createdAt)}</small>
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <div className="user-chip" onClick={() => { setBellOpen(false); setMenuOpen((open) => !open); }}>
                <span className="user-avatar">{initials}</span>
                <span className="user-name">{user?.firstName}</span>
                <div className={`user-menu${menuOpen ? ' show' : ''}`}>
                  <Link to="/profile">Profile</Link>
                  <button type="button" onClick={resetDemo}>Reset demo data</button>
                  <hr />
                  <button type="button" onClick={signOut}>Sign out</button>
                </div>
              </div>
            </div>
          </nav>
        </div>
      </header>

      <main>
        <div className="shell">
          <Suspense fallback={<div className="txn-result-count">Loading page...</div>}>
            <Outlet />
          </Suspense>
        </div>
      </main>
      <footer className="ax-footer">&copy; 2026 ApexLedger &mdash; your data is stored privately in this browser.</footer>
    </>
  );
}
