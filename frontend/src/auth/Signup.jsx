import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import PageStyle from '../shared/PageStyle.jsx';
import { useAuth } from './AuthContext.jsx';
import css from './signup.css?inline';

export function scorePassword(value) {
  let score = 0;
  if (value.length >= 6) score += 1;
  if (value.length >= 10) score += 1;
  if (/[0-9]/.test(value)) score += 1;
  if (/[A-Z]/.test(value)) score += 1;
  return score;
}

export default function Signup() {
  const { user, signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '' });
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState('');
  const score = scorePassword(form.password);

  if (user) return <Navigate to="/dashboard" replace />;

  const set = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  const onSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!terms) return setError('Please agree to the Terms of Service and Privacy Policy.');
    if (score < 2)
      return setError('Choose a stronger password — at least 6 characters, ideally with a number.');
    try {
      await signup({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not create your account. Please try again.');
    }
  };

  return (
    <div className="page-signup">
      <PageStyle css={css} />
      <div className="glow">
        <div className="blob b1"></div>
        <div className="blob b2"></div>
      </div>
      <Link className="back" to="/">
        ← Back to ApexLedger
      </Link>
      <section className="panel">
        <div className="card">
          <div className="head">
            <h2>Create your account</h2>
            <p>
              Already have one? <Link to="/login">Sign in</Link>
            </p>
          </div>
          <div className="err" id="err" style={{ display: error ? 'block' : 'none' }}>
            {error}
          </div>
          <div className="oauth">
            <button className="social" type="button">
              ◐ Google
            </button>
            <button className="social" type="button">
              ⌘ Apple
            </button>
          </div>
          <div className="divider">or sign up with email</div>
          <form id="signupForm" onSubmit={onSubmit}>
            <div className="row">
              <div className="field">
                <label htmlFor="fname">First name</label>
                <input
                  id="fname"
                  value={form.firstName}
                  onChange={set('firstName')}
                  type="text"
                  placeholder="Andy"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="lname">Last name</label>
                <input
                  id="lname"
                  value={form.lastName}
                  onChange={set('lastName')}
                  type="text"
                  placeholder="Taylor"
                  required
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                value={form.email}
                onChange={set('email')}
                type="email"
                placeholder="you@example.com"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="pass">Password</label>
              <input
                id="pass"
                value={form.password}
                onChange={set('password')}
                type="password"
                placeholder="Create a password"
                required
              />
              <div className="strength">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className={i < score ? 'active' : ''} />
                ))}
              </div>
            </div>
            <div className="terms">
              <input
                id="terms"
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
                type="checkbox"
                required
              />
              <span>
                I agree to ApexLedger's <a href="#">Terms of Service</a> and{' '}
                <a href="#">Privacy Policy</a>.
              </span>
            </div>
            <button className="submit" type="submit">
              Create account →
            </button>
          </form>
          <div className="foot">Your data is encrypted end to end</div>
        </div>
      </section>
      <section className="brand">
        <Link className="logo" to="/">
          <span className="mark"></span> ApexLedger
        </Link>
        <div className="copy">
          <h1>Every dollar, quietly accounted for.</h1>
          <p>
            Set up in under five minutes. No card required to start, and you can disconnect anytime.
          </p>
          <div className="checklist">
            <div className="item">
              <span className="tick">✓</span> Automatic budgets from your spending history
            </div>
            <div className="item">
              <span className="tick">✓</span> Goals with a real completion date
            </div>
            <div className="item">
              <span className="tick">✓</span> One dashboard for every account
            </div>
          </div>
        </div>
        <div></div>
      </section>
    </div>
  );
}
