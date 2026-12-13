import { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { categoryColor, money, thisMonth } from '../shared/format.js';
import PageState from '../shared/PageState.jsx';
import { fetchTransactions } from '../transactions/transactionsSlice.js';

function lastMonths(n) {
  const out = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}
const label = (key) => new Date(`${key}-01T00:00:00`).toLocaleString('en-IN', { month: 'short' });
const total = (rows, type) => rows.filter((t) => t.type === type).reduce((s, t) => s + Number(t.amount), 0);

export default function Insights() {
  const dispatch = useDispatch();
  const { items, status, error } = useSelector((s) => s.transactions);

  useEffect(() => {
    dispatch(fetchTransactions());
  }, [dispatch]);

  const data = useMemo(() => {
    const months = lastMonths(6).map((key) => {
      const rows = items.filter((t) => t.date.startsWith(key));
      const income = total(rows, 'income');
      const expense = total(rows, 'expense');
      return { key, income, expense, net: income - expense };
    });
    const byCategory = {};
    items
      .filter((t) => t.type === 'expense' && t.date.startsWith(thisMonth()))
      .forEach((t) => {
        byCategory[t.category] = (byCategory[t.category] || 0) + Number(t.amount);
      });
    return {
      months,
      maxBar: Math.max(1, ...months.flatMap((m) => [m.income, m.expense])),
      maxNet: Math.max(1, ...months.map((m) => Math.abs(m.net))),
      top: Object.entries(byCategory).sort((a, b) => b[1] - a[1]).slice(0, 7),
    };
  }, [items]);

  const wait = PageState({ status, error, onRetry: () => dispatch(fetchTransactions()) });

  return (
    <section className="view active">
      <div className="view-head">
        <div>
          <div className="kicker">THE NUMBERS</div>
          <h1>Insights</h1>
          <p>Patterns in your spending, without the digging.</p>
        </div>
      </div>
      {wait}
      {status === 'succeeded' && (
        <>
          <div className="row-2">
            <div className="card static">
              <div className="card-head">
                <div>
                  <div className="card-title">Income vs expenses</div>
                  <div className="card-sub">Last 6 months</div>
                </div>
              </div>
              <div className="dualbars">
                {data.months.map((m) => (
                  <div className="grp" key={m.key}>
                    <div className="b inc" style={{ height: `${Math.max(4, Math.round((m.income / data.maxBar) * 100))}%` }} title={`Income ${money(m.income)}`} />
                    <div className="b exp" style={{ height: `${Math.max(4, Math.round((m.expense / data.maxBar) * 100))}%` }} title={`Expenses ${money(m.expense)}`} />
                  </div>
                ))}
              </div>
              <div className="dualbars-labels">
                {data.months.map((m) => (
                  <span key={m.key}>{label(m.key)}</span>
                ))}
              </div>
              <div className="legend-row">
                <div className="li"><span className="sw sw-income" />Income</div>
                <div className="li"><span className="sw sw-expense" />Expenses</div>
              </div>
            </div>

            <div className="card static">
              <div className="card-head">
                <div>
                  <div className="card-title">Top categories</div>
                  <div className="card-sub">This month, by spend</div>
                </div>
              </div>
              {data.top.length === 0 ? (
                <div className="empty-state">
                  <div className="et">No spending yet</div>
                  <div className="es">Top categories appear once you log expenses.</div>
                </div>
              ) : (
                data.top.map(([name, amount]) => (
                  <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 13 }}>
                    <div style={{ width: 110, fontSize: 12.5, color: '#9aa39f', flex: 'none' }}>{name}</div>
                    <div style={{ flex: 1, height: 8, borderRadius: 20, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${Math.round((amount / data.top[0][1]) * 100)}%`, background: categoryColor(name), borderRadius: 20 }} />
                    </div>
                    <div className="mono" style={{ width: 84, textAlign: 'right', fontSize: 12 }}>{money(amount)}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card static" style={{ marginTop: 18 }}>
            <div className="card-head">
              <div>
                <div className="card-title">Net savings trend</div>
                <div className="card-sub">Income minus expenses, 6 months</div>
              </div>
            </div>
            <div className="bars" style={{ height: 120 }}>
              {data.months.map((m) => (
                <div
                  key={m.key}
                  className="b"
                  title={money(m.net)}
                  style={{
                    height: `${Math.max(4, Math.round((Math.abs(m.net) / data.maxNet) * 100))}%`,
                    background: m.net >= 0 ? 'linear-gradient(180deg,#b7d6bd,rgba(183,214,189,0.25))' : 'linear-gradient(180deg,#d99b91,rgba(217,155,145,0.25))',
                  }}
                />
              ))}
            </div>
            <div className="bars-labels">
              {data.months.map((m) => (
                <span key={m.key}>{label(m.key)}</span>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
