import { useEffect } from 'react';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import SpendingChart from '../components/charts/SpendingChart';
import IncomeExpenseChart from '../components/charts/IncomeExpenseChart';
import ProjectedExpensesChart from '../components/charts/ProjectedExpensesChart';
import VoiceButton from '../components/VoiceButton';
import { formatMonthYear } from '../utils/date';
import './Dashboard.css';

export default function Dashboard() {
  const {
    fetchAll,
    fetchHistorical,
    transactions,
    historicalTransactions,
    budgets,
    totalIncome,
    totalExpenses,
    spendingByCategory,
    loading,
  } = useFinance();
  const { profile } = useAuth();

  useEffect(() => {
    fetchAll();
    fetchHistorical();
  }, []);

  const currency = profile?.currency || 'USD';
  const savingsGoal = profile?.savings_goal || 0;
  const netSavings = totalIncome - totalExpenses;
  const spendableBudget = totalIncome - savingsGoal - totalExpenses;
  const totalSpendable = totalIncome - savingsGoal;
  const spentPercent =
    totalSpendable > 0 ? Math.min((totalExpenses / totalSpendable) * 100, 100) : 100;
  const savingsColor =
    spentPercent >= 100 ? 'var(--danger)' : spentPercent >= 80 ? '#f59e0b' : 'var(--success)';

  const firstName = profile?.name ? profile.name.split(' ')[0] : 'there';
  const currentMonth = formatMonthYear(new Date());

  const netDotColor = netSavings >= 0 ? '#4ade80' : '#f87171';

  return (
    <div className="dashboard">
      {/* Hero Banner */}
      <div className="dashboard-hero">
        <div className="hero-blob" />
        <div className="hero-blob-2" />

        <div className="hero-top">
          <h1 className="hero-greeting">Hi, {firstName} 👋</h1>
          <span className="hero-month">{currentMonth}</span>
        </div>

        <div className="hero-stats">
          <div className="hero-stat">
            <div className="hero-stat-label">Income</div>
            <div className="hero-stat-value">
              {currency} {totalIncome.toFixed(2)}
            </div>
          </div>

          <div className="hero-stat">
            <div className="hero-stat-label">Expenses</div>
            <div className="hero-stat-value">
              {currency} {totalExpenses.toFixed(2)}
            </div>
          </div>

          <div className="hero-stat">
            <div className="hero-stat-label">Net Savings</div>
            <div className="hero-stat-value">
              <span
                className="hero-stat-dot"
                style={{ background: netDotColor }}
              />
              {currency} {netSavings.toFixed(2)}
            </div>
          </div>

          <div className="hero-stat">
            <div className="hero-stat-label">Savings Goal</div>
            <div className="hero-stat-value">
              {currency} {savingsGoal.toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      {loading ? (
        <div className="dashboard-loading">Loading your data…</div>
      ) : (
        <div className="dashboard-body">
          {/* Flat grid: FinVoice spans rows, charts fill right */}
          <div className="dashboard-main">
            <div className={`dash-card ai-widget finvoice-tall${savingsGoal > 0 ? ' finvoice-2row' : ''}`}>
              <h3 className="dash-card-title" style={{ textAlign: 'center', width: '100%', fontSize: '1.3rem', fontWeight: 700 }}>Ask FinVoice</h3>
              <VoiceButton />
            </div>

            <div className="dash-card finvoice-chart-1">
              <h3 className="dash-card-title">Spending by Category</h3>
              <SpendingChart spendingByCategory={spendingByCategory} />
            </div>

            <div className="dash-card finvoice-chart-2">
              <h3 className="dash-card-title">Income vs Expenses</h3>
              <IncomeExpenseChart transactions={historicalTransactions} />
            </div>

            {savingsGoal > 0 && (
              <div className="budget-card dashboard-budget">
                <div className="savings-goal-header">
                  <h3>Spending Budget</h3>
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
          </div>

          {/* Projected Expenses full width */}
          <div className="dash-card">
            <h3 className="dash-card-title">Projected Expenses</h3>
            <ProjectedExpensesChart transactions={transactions} budgets={budgets} />
          </div>
        </div>
      )}
    </div>
  );
}
