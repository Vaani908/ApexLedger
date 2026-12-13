import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import PageStyle from '../shared/PageStyle.jsx';
import { useAuth } from './AuthContext.jsx';
import css from './login.css?inline';

const REMEMBER_KEY = 'apexledger_remember_email';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(() => localStorage.getItem(REMEMBER_KEY) || '');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(() => Boolean(localStorage.getItem(REMEMBER_KEY)));
  const [error, setError] = useState('');

  if (user) return <Navigate to="/dashboard" replace />;

  const onSubmit = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await login(email.trim(), password);
      if (remember) localStorage.setItem(REMEMBER_KEY, email.trim());
      else localStorage.removeItem(REMEMBER_KEY);
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not sign in. Please try again.');
    }
  };

  const onForgot = (event) => {
    event.preventDefault();
    window.alert('Password reset option selected.');
  };

  return (
    <div className="page-login">
      <PageStyle css={css} />
      <div className="glow">
        <div className="blob b1"></div>
        <div className="blob b2"></div>
      </div>
      <Link className="back" to="/">
        ← Back to ApexLedger
      </Link>
      <section className="brand-panel">
        <Link className="brand" to="/">
          <span className="mark"></span>
          ApexLedger
        </Link>
        <div className="copy">
          <h1>Welcome back to your quiet corner of the internet for money.</h1>
          <p>
            Sign in to see this month's spending, check in on your goals, and pick up right where
            you left off.
          </p>
        </div>
        <div className="stats">
          <div className="s">
            <div className="num">94.6%</div>
            <div className="lbl">On-budget days</div>
          </div>
          <div className="s">
            <div className="num">$71.4k</div>
            <div className="lbl">Avg. net worth tracked</div>
          </div>
          <div className="s">
            <div className="num">4.2 min</div>
            <div className="lbl">Setup time</div>
          </div>
        </div>
      </section>
      <section className="form-panel">
        <div className="card">
          <div className="head">
            <h2>Sign in</h2>
            <p>
              New to ApexLedger?
              <Link to="/signup">Create an account</Link>
            </p>
          </div>
          <div className="error" id="err" style={{ display: error ? 'block' : 'none' }}>
            {error}
          </div>
          <div className="oauth">
            <button className="oauth-btn" type="button">
              ◐ Google
            </button>
            <button className="oauth-btn" type="button">
              ⌘ Apple
            </button>
          </div>
          <div className="divider">or sign in with email</div>
          <form id="loginForm" onSubmit={onSubmit}>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                placeholder="you@example.com"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type="password"
                placeholder="••••••••"
                required
              />
            </div>
            <div className="row">
              <label className="remember">
                <input
                  id="remember"
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                Remember me
              </label>
              <a href="#" id="forgot" onClick={onForgot}>
                Forgot password?
              </a>
            </div>
            <button className="submit" type="submit">
              Sign in →
            </button>
          </form>
          <div className="foot">Protected with 256-bit encryption</div>
        </div>
      </section>
    </div>
  );
}
