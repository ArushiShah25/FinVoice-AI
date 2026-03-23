import { useEffect } from 'react';
import { useFinance } from '../context/FinanceContext';
import SpendingChart from '../components/charts/SpendingChart';
import IncomeExpenseChart from '../components/charts/IncomeExpenseChart';
import VoiceButton from '../components/VoiceButton';
import './Dashboard.css';

export default function Dashboard() {
  const { fetchAll, transactions, totalIncome, totalExpenses, netSavings, spendingByCategory, loading } = useFinance();

  useEffect(() => { fetchAll(); }, []);

  const recent = transactions.slice(0, 5);

  return (
    <div className="page">
      <div className="dashboard-header">
        <div>
          <h2>Dashboard</h2>
          <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
            {new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}
          </p>
        </div>
        <VoiceButton />
      </div>

      {loading ? <p style={{ color: 'var(--muted)' }}>Loading...</p> : (
        <>
          <div className="grid-3" style={{ marginBottom: '1.5rem' }}>
            <div className="stat-card">
              <div className="label">Total Income</div>
              <div className="value income">${totalIncome.toFixed(2)}</div>
            </div>
            <div className="stat-card">
              <div className="label">Total Expenses</div>
              <div className="value expense">${totalExpenses.toFixed(2)}</div>
            </div>
            <div className="stat-card">
              <div className="label">Net Savings</div>
              <div className="value" style={{ color: netSavings >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                ${netSavings.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
            <div className="card">
              <h3 style={{ marginBottom: '1rem', fontSize: '1rem' }}>Spending by Category</h3>
              <SpendingChart spendingByCategory={spendingByCategory} />
            </div>
            <div className="card">
              <h3 style={{ marginBottom: '1rem', fontSize: '1rem' }}>Income vs Expenses</h3>
              <IncomeExpenseChart transactions={transactions} />
            </div>
          </div>

          <div className="card">
            <h3 style={{ marginBottom: '1rem', fontSize: '1rem' }}>Recent Transactions</h3>
            {recent.length === 0 ? (
              <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>No transactions yet. Add one in the Transactions tab.</p>
            ) : (
              <div className="tx-list">
                {recent.map((t) => (
                  <div className="tx-row" key={t.id}>
                    <div>
                      <span className="tx-desc">{t.description || t.category}</span>
                      <span className="tx-meta">{t.category} · {new Date(t.date).toLocaleDateString()}</span>
                    </div>
                    <span className={`tx-amount ${t.type}`}>
                      {t.type === 'income' ? '+' : '-'}${t.amount.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
