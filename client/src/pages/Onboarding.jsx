import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import './Onboarding.css';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD'];
const EXPENSE_CATEGORIES = ['Rent', 'Utilities', 'Entertainment', 'Transport', 'Education', 'Health', 'Shopping', 'Other'];

const STEPS = ['Income', 'Savings Goal', 'Fixed Expenses', 'All Set!'];

export default function Onboarding() {
  const navigate = useNavigate();
  const { setProfile } = useAuth();

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [income, setIncome] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [savingsGoal, setSavingsGoal] = useState('');
  const [fixedExpenses, setFixedExpenses] = useState([]);
  const [expenseForm, setExpenseForm] = useState({ label: '', amount: '', category: 'Rent' });

  const addExpense = () => {
    if (!expenseForm.label || !expenseForm.amount) return;
    setFixedExpenses([...fixedExpenses, { ...expenseForm, amount: parseFloat(expenseForm.amount) }]);
    setExpenseForm({ label: '', amount: '', category: 'Rent' });
  };

  const removeExpense = (i) => setFixedExpenses(fixedExpenses.filter((_, idx) => idx !== i));

  const goToSummary = () => {
    // auto-add any partially filled expense before moving to summary
    if (expenseForm.label && expenseForm.amount) {
      setFixedExpenses(prev => [...prev, { ...expenseForm, amount: parseFloat(expenseForm.amount) }]);
      setExpenseForm({ label: '', amount: '', category: 'Rent' });
    }
    setStep(3);
  };

  const finish = async () => {
    setSaving(true);
    setError('');
    try {
      const { data } = await api.put('/api/profile', {
        monthly_income: parseFloat(income) || 0,
        savings_goal: parseFloat(savingsGoal) || 0,
        currency,
        fixed_expenses: fixedExpenses,
        onboarding_complete: true,
      });
      setProfile(data);
      // Log income + fixed expenses as transactions for this month immediately
      await api.post('/api/auto-populate');
      // Mark this month as populated so FinanceContext doesn't duplicate it
      const now = new Date();
      localStorage.setItem(`autoPopulated_${data.user_id}`, `${now.getFullYear()}-${now.getMonth() + 1}`);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="onboarding-bg">
      <div className="onboarding-card">
        {/* Progress bar */}
        <div className="onboarding-progress">
          {STEPS.map((s, i) => (
            <div key={s} className={`onboarding-step-dot ${i <= step ? 'active' : ''}`} />
          ))}
        </div>
        <p className="onboarding-step-label">Step {step + 1} of {STEPS.length}</p>

        {/* Step 1 — Income */}
        {step === 0 && (
          <div className="onboarding-body">
            <h2>Welcome to FinVoice</h2>
            <p>Let's set up your financial profile. What's your monthly income?</p>
            <div className="profile-field" style={{ marginBottom: '1rem' }}>
              <label style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Currency</label>
              <select value={currency} onChange={e => setCurrency(e.target.value)} className="ob-select" style={{ width: '100%' }}>
                {CURRENCIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="profile-field" style={{ marginBottom: '1.5rem' }}>
              <label style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Monthly Income</label>
              <input
                type="number"
                placeholder="e.g. 3000"
                value={income}
                onChange={e => setIncome(e.target.value)}
                className="ob-input full"
                min="0"
              />
            </div>
            <button className="ob-btn" onClick={() => setStep(1)} disabled={!income}>
              Next
            </button>
          </div>
        )}

        {/* Step 2 — Savings Goal */}
        {step === 1 && (
          <div className="onboarding-body">
            <h2>Set Your Savings Goal</h2>
            <p>How much do you want to save each month?</p>
            <p className="ob-tip">A common rule is to save at least 20% of your income (~{currency} {income ? Math.round(income * 0.2) : '—'}/mo)</p>
            <input
              type="number"
              placeholder={`e.g. ${income ? Math.round(income * 0.2) : '500'}`}
              value={savingsGoal}
              onChange={e => setSavingsGoal(e.target.value)}
              className="ob-input full"
              min="0"
            />
            <div className="ob-btn-row">
              <button className="ob-btn secondary" onClick={() => setStep(0)}>Back</button>
              <button className="ob-btn" onClick={() => setStep(2)} disabled={!savingsGoal}>Next</button>
            </div>
          </div>
        )}

        {/* Step 3 — Fixed Expenses */}
        {step === 2 && (
          <div className="onboarding-body">
            <h2>Fixed Monthly Expenses</h2>
            <p>Add your recurring bills — rent, subscriptions, EMIs, etc.</p>

            <div className="ob-expense-form">
              <input
                type="text"
                placeholder="Label (e.g. Rent)"
                value={expenseForm.label}
                onChange={e => setExpenseForm({ ...expenseForm, label: e.target.value })}
                className="ob-input"
              />
              <input
                type="number"
                placeholder="Amount"
                value={expenseForm.amount}
                onChange={e => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                className="ob-input"
                min="0"
              />
              <select
                value={expenseForm.category}
                onChange={e => setExpenseForm({ ...expenseForm, category: e.target.value })}
                className="ob-select"
              >
                {EXPENSE_CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
              <button className="ob-btn add" onClick={addExpense}>Add</button>
            </div>

            {fixedExpenses.length > 0 && (
              <ul className="ob-expense-list">
                {fixedExpenses.map((e, i) => (
                  <li key={i}>
                    <span className="ob-expense-label">{e.label}</span>
                    <span className="ob-expense-cat">{e.category}</span>
                    <span className="ob-expense-amount">{currency} {e.amount.toFixed(2)}</span>
                    <button className="ob-remove" onClick={() => removeExpense(i)}>✕</button>
                  </li>
                ))}
              </ul>
            )}

            <div className="ob-btn-row">
              <button className="ob-btn secondary" onClick={() => setStep(1)}>Back</button>
              <button className="ob-btn secondary" onClick={() => setStep(3)}>Skip</button>
              <button className="ob-btn" onClick={goToSummary}>Next</button>
            </div>
          </div>
        )}

        {/* Step 4 — Summary */}
        {step === 3 && (
          <div className="onboarding-body center">
            <div className="ob-check">✓</div>
            <h2>You're all set!</h2>
            <p>Here's your financial profile:</p>
            <div className="ob-summary">
              <div className="ob-summary-row">
                <span>Monthly Income</span>
                <strong>{currency} {parseFloat(income).toLocaleString()}</strong>
              </div>
              <div className="ob-summary-row">
                <span>Savings Goal</span>
                <strong>{currency} {parseFloat(savingsGoal).toLocaleString()}/mo</strong>
              </div>
              <div className="ob-summary-row">
                <span>Fixed Expenses</span>
                <strong>{fixedExpenses.length} item{fixedExpenses.length !== 1 ? 's' : ''}</strong>
              </div>
            </div>
            {error && <p style={{ color: '#ef4444', fontSize: '0.85rem', marginBottom: '0.75rem' }}>{error}</p>}
            <button className="ob-btn" onClick={finish} disabled={saving}>
              {saving ? 'Saving...' : 'Go to Dashboard →'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
