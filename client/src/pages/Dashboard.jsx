import { useEffect } from 'react';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import SpendingChart from '../components/charts/SpendingChart';
import IncomeExpenseChart from '../components/charts/IncomeExpenseChart';
import ProjectedExpensesChart from '../components/charts/ProjectedExpensesChart';
import VoiceButton from '../components/VoiceButton';
import { formatDate, formatMonthYear } from '../utils/date';
import './Dashboard.css';

export default function Dashboard() {
  const { fetchAll, transactions, budgets, totalIncome, totalExpenses, spendingByCategory, loading } = useFinance();
  const { profile } = useAuth();

  useEffect(() => { fetchAll(); }, []);

  const recent = transactions.slice(0, 3);
  const currency = profile?.currency || 'USD';
  const savingsGoal = profile?.savings_goal || 0;
  const spendableBudget = totalIncome - savingsGoal - totalExpenses;
  const totalSpendable = totalIncome - savingsGoal;
  const spentPercent = totalSpendable > 0 ? Math.min((totalExpenses / totalSpendable) * 100, 100) : 100;
  const savingsColor = spentPercent >= 100 ? 'var(--danger)' : spentPercent >= 80 ? '#f59e0b' : 'var(--success)';

  return (
    <div className="page">
      <div className="dashboard-header">
        <div>
          <h2>Dashboard</h2>
          <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
            {formatMonthYear(new Date())}
          </p>
        </div>
        <VoiceButton />
      </div>

      {loading ? <p style={{ color: 'var(--muted)' }}>Loading...</p> : (
        <>
          <div className="grid-3" style={{ marginBottom: '1.5rem' }}>
            <div className="stat-card">
              <div className="label">Total Income</div>
              <div className="value income">{currency} {totalIncome.toFixed(2)}</div>
            </div>
            <div className="stat-card">
              <div className="label">Total Expenses</div>
              <div className="value expense">{currency} {totalExpenses.toFixed(2)}</div>
            </div>
            <div className="stat-card">
              <div className="label">Net Savings</div>
              <div className="value" style={{ color: (totalIncome - totalExpenses) >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                {currency} {(totalIncome - totalExpenses).toFixed(2)}
              </div>
            </div>
          </div>

          {savingsGoal > 0 && (
            <div className="card" style={{ marginBottom: '1.5rem' }}>
              <div className="savings-goal-header">
                <h3 style={{ fontSize: '1rem' }}>Spending Budget</h3>
                <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                  Goal: save {currency} {savingsGoal.toFixed(2)}/mo
                </span>
              </div>
              <div className="savings-progress-bar">
                <div
                  className="savings-progress-fill"
                  style={{ width: `${spentPercent}%`, background: savingsColor }}
                />
              </div>
              <p style={{ fontSize: '0.8rem', color: savingsColor, marginTop: '0.5rem', fontWeight: 500 }}>
                {spendableBudget >= 0
                  ? `You can still spend ${currency} ${spendableBudget.toFixed(2)} this month`
                  : `You've exceeded your budget by ${currency} ${Math.abs(spendableBudget).toFixed(2)}`}
              </p>
            </div>
          )}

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

          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ marginBottom: '0.25rem', fontSize: '1rem' }}>Projected Expenses</h3>
            <ProjectedExpensesChart transactions={transactions} budgets={budgets} />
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
                      <span className="tx-meta">{t.category} · {formatDate(t.date)}</span>
                    </div>
                    <span className={`tx-amount ${t.type}`}>
                      {t.type === 'income' ? '+' : '-'}{currency} {t.amount.toFixed(2)}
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
