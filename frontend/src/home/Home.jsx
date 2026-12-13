import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import PageStyle from '../shared/PageStyle.jsx';
import css from './home.css?inline';

export default function Home() {
  const { user } = useAuth();

  const scrollToHow = () => {
    document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      <PageStyle css={css} />
      <div className="glow">
        <div className="blob b1"></div>
        <div className="blob b2"></div>
        <div className="blob b3"></div>
      </div>
      <header>
        <div className="wrap">
          <nav className="nav">
            <div className="brand">
              <span className="mark"></span> ApexLedger
            </div>
            <div className="links">
              <a href="#overview">Overview</a>
              <a href="#features">Budgets</a>
              <a href="#how">Goals</a>
              <a href="#deep-insights">Insights</a>
              <a href="#pricing">Pricing</a>
            </div>
            <div className="actions">
              <Link className="login" id="loginLink" to={user ? '/dashboard' : '/login'}>
                {user ? 'Dashboard' : 'Sign in'}
              </Link>
              <Link className="btn primary" id="signupLink" to={user ? '/dashboard' : '/signup'}>
                {user ? 'Go to Dashboard' : 'Get Started'}
              </Link>
            </div>
          </nav>
        </div>
      </header>
      <main>
        <section className="hero" id="overview">
          <p className="hero-eyebrow">Smart Personal Finance Manager</p>
          <button className="player" aria-label="Play demo">
            ▶
          </button>
          <div className="badge">
            <span className="dot">C</span> New — automatic goal tracking →
          </div>
          <h1 className="headline">
            Every dollar,
            <br />
            <em>quietly</em> accounted for.
          </h1>
          <p className="subhead">
            ApexLedger links your accounts, sorts your spending, and shows you exactly where you
            stand — no spreadsheets, no guesswork.
          </p>
          <div className="cta">
            <Link className="btn primary" id="heroBtn" to={user ? '/dashboard' : '/signup'}>
              {user ? 'Go to Dashboard' : 'Open ApexLedger'} <span className="arrow">↗</span>
            </Link>
            <button className="btn ghost" id="howBtn" onClick={scrollToHow}>
              See how it works
            </button>
          </div>
          <div className="indicator">
            <span className="icon">↓</span> 01/03 · Scroll down
          </div>
          <div className="tracker">
            <div className="label">Your month, so far</div>
            <div className="bar">
              <span></span>
            </div>
          </div>
        </section>
        <div className="wrap">
          <div className="ticker">
            <small>Connects with 12,000+ banks and cards</small>
            <span>Chase</span>
            <span>Ally</span>
            <span>Wells Fargo</span>
            <span>Chime</span>
            <span>Amex</span>
            <span>Capital One</span>
            <span>SoFi</span>
          </div>
        </div>
        <section id="features">
          <div className="wrap">
            <div className="header fade">
              <div className="kicker">WHAT ApexLedger DOES</div>
              <h2>One view. Every account.</h2>
              <p>
                Everything you'd track on a whiteboard or a dozen tabs — handled in one calm place.
              </p>
            </div>
            <div className="grid fade">
              <div className="card">
                <div className="icon">◇</div>
                <h3>Budgets that adjust</h3>
                <p>
                  Set spending limits by category. ApexLedger reallocates automatically when a bill
                  runs high, so you're never staring at a red number with no explanation.
                </p>
              </div>
              <div className="card">
                <div className="icon">◎</div>
                <h3>Goals with a timeline</h3>
                <p>
                  Name what you're saving for. ApexLedger shows the date you'll actually hit it at
                  your current pace, and what changes if you save a little more each week.
                </p>
              </div>
              <div className="card">
                <div className="icon">✦</div>
                <h3>Spending, explained</h3>
                <p>
                  Every transaction is sorted the moment it lands. See where a category crept up
                  this month, in plain language, not just a pie chart.
                </p>
              </div>
            </div>
          </div>
        </section>
        <section id="how">
          <div className="wrap">
            <div className="header fade">
              <div className="kicker">GETTING STARTED</div>
              <h2>Set up once. Stay current forever.</h2>
            </div>
            <div className="steps fade">
              <div className="step">
                <div className="num">01</div>
                <h4>Link your accounts</h4>
                <p>
                  Connect checking, savings, cards, and investments. Read-only, encrypted, and
                  revocable at any time.
                </p>
              </div>
              <div className="step">
                <div className="num">02</div>
                <h4>ApexLedger sorts everything</h4>
                <p>
                  Transactions land already categorized. Fix one and ApexLedger remembers it for
                  next time.
                </p>
              </div>
              <div className="step">
                <div className="num">03</div>
                <h4>Check in when you like</h4>
                <p>
                  A weekly digest, or open the app any time for a live picture of where things
                  stand.
                </p>
              </div>
            </div>
          </div>
        </section>
        <section id="panel">
          <div className="wrap">
            <div className="panel fade">
              <div className="content">
                <h3>Built for the numbers people actually check.</h3>
                <p>
                  Not vanity metrics — the four things people open a finance app to see: what's
                  coming in, what's going out, what's growing, and what's left over.
                </p>
                <Link className="btn primary" to="/signup">
                  Create your account and try ↗
                </Link>
              </div>
              <div className="stats">
                <div className="stat">
                  <div className="num">$3.2k</div>
                  <div className="label">Avg. saved / year by ApexLedger users</div>
                </div>
                <div className="stat">
                  <div className="num">4.2 min</div>
                  <div className="label">Time to link all accounts</div>
                </div>
                <div className="stat">
                  <div className="num">98.7%</div>
                  <div className="label">Transactions auto-categorized</div>
                </div>
                <div className="stat">
                  <div className="num">256-bit</div>
                  <div className="label">Encryption, always on</div>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section id="deep-insights">
          <div className="wrap">
            <div className="header fade">
              <div className="kicker">MEET MARVELLOUS INSIGHTS</div>
              <h2>The numbers, without the digging.</h2>
              <p>ApexLedger turns raw transactions into four answers you actually check.</p>
            </div>
            <div className="grid fade">
              <div className="card">
                <div className="ring">
                  <div className="box">
                    <div className="circle">
                      <div className="center">
                        <span className="val">94.6%</span>
                      </div>
                    </div>
                  </div>
                  <div className="label">
                    On-budget days
                    <br />
                    this month
                  </div>
                </div>
                <h4>Staying on track</h4>
                <p>
                  A running score of how many days you spent within your set limits — not just a
                  pass/fail budget at month end.
                </p>
              </div>
              <div className="card">
                <div className="bars">
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
                <h4>Spending by category</h4>
                <p>
                  Rent, groceries, transport, and everything else, ranked by where your money
                  actually went this month.
                </p>
              </div>
              <div className="card">
                <div className="split">
                  <div>
                    <div className="label">Net worth</div>
                    <div className="val">$71.4k</div>
                  </div>
                  <div>
                    <div className="label">This quarter</div>
                    <div className="val positive">+12.4%</div>
                  </div>
                </div>
                <h4>Growing steadily</h4>
                <p>
                  Assets minus debts, tracked over time, so you can see progress that a single
                  balance never shows.
                </p>
              </div>
              <div className="card">
                <div className="bars palette">
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
                <h4>Budget allocation</h4>
                <p>
                  How this month's income was split across needs, savings, investing, and everything
                  else — set your own mix.
                </p>
              </div>
            </div>
          </div>
        </section>
        <section id="wallet">
          <div className="wrap">
            <div className="header fade">
              <div className="kicker">LIVE VIEW</div>
              <h2>Every account, always in sync.</h2>
            </div>
            <div className="orbit fade">
              <div className="stage">
                <svg className="ring" viewBox="0 0 320 320">
                  <circle className="bg" cx="160" cy="160" r="140"></circle>
                  <circle className="fg" cx="160" cy="160" r="140"></circle>
                </svg>
                <div className="core">
                  <div className="aura"></div>
                  <div className="amount">+$3,742</div>
                  <div className="status">Step 01 · Syncing accounts</div>
                </div>
                <div className="node">
                  <span className="arrow">↑</span>
                  <span className="details">
                    <span className="title">Sent</span>
                    <span className="val">$148 · Netflix</span>
                  </span>
                </div>
                <div className="node">
                  <span className="arrow">↓</span>
                  <span className="details">
                    <span className="title">Received</span>
                    <span className="val">$1,030 · Payroll</span>
                  </span>
                </div>
                <div className="node">
                  <span className="arrow">⋯</span>
                  <span className="details">
                    <span className="title">Pending</span>
                    <span className="val">$94 · Groceries</span>
                  </span>
                </div>
              </div>
              <div className="summary">
                <h3>Every transaction, tracked the moment it happens.</h3>
                <p>
                  No overnight refresh, no manual import. Balances and categories update live as
                  your banks report them.
                </p>
                <div className="tags">
                  <span className="tag">✓ Auto-synced</span>
                  <span className="tag">🔒 Encrypted</span>
                  <span className="tag">◆ Smart categorization</span>
                  <span className="tag">⟳ Real-time</span>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section id="pricing">
          <div className="wrap">
            <div className="banner fade">
              <h2>Your finances, in one calm view.</h2>
              <p>Free to start. No card required.</p>
              <div className="cta">
                <Link className="btn primary" id="pricingBtn" to={user ? '/dashboard' : '/signup'}>
                  {user ? 'Go to Dashboard' : 'Open ApexLedger'} <span className="arrow">↗</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <footer>
        <div className="wrap">
          <div className="top">
            <div className="identity">
              <div className="brand">
                <span className="mark"></span> ApexLedger
              </div>
              <p>A personal finance manager for people who'd rather check one place than five.</p>
            </div>
            <div className="sitemap">
              <div className="col">
                <h5>Product</h5>
                <a href="#features">Budgets</a>
                <a href="#how">Goals</a>
                <a href="#panel">Insights</a>
                <a href="#pricing">Pricing</a>
              </div>
              <div className="col">
                <h5>Company</h5>
                <a href="#">About</a>
                <a href="#">Careers</a>
              </div>
              <div className="col">
                <h5>Support</h5>
                <a href="#">Help center</a>
                <a href="#">Contact</a>
                <a href="#">Status</a>
              </div>
            </div>
          </div>
          <div className="bottom">
            <span>© 2026 ApexLedger Financial, Inc.</span>
            <span>Privacy · Terms · Licenses</span>
          </div>
        </div>
      </footer>
    </>
  );
}
