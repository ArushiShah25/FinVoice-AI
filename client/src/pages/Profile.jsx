import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './Profile.css';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD'];
const EXPENSE_CATEGORIES = ['Rent', 'Utilities', 'Entertainment', 'Transport', 'Education', 'Health', 'Shopping', 'Other'];

export default function Profile() {
  const { user, profile, setProfile } = useAuth();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({ name: '', monthly_income: '', savings_goal: '', currency: 'USD' });
  const [fixedExpenses, setFixedExpenses] = useState([]);
  const [expenseForm, setExpenseForm] = useState({ label: '', amount: '', category: 'Rent' });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [avatar, setAvatar] = useState(null);

  useEffect(() => {
    if (profile) {
      setForm({
        name: profile.name || '',
        monthly_income: profile.monthly_income || '',
        savings_goal: profile.savings_goal || '',
        currency: profile.currency || 'USD',
      });
      setFixedExpenses(profile.fixed_expenses || []);
    }
    if (user?.id) {
      const saved = localStorage.getItem(`avatar_${user.id}`);
      if (saved) setAvatar(saved);
    }
  }, [profile, user?.id]);

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      setAvatar(dataUrl);
      if (user?.id) {
        localStorage.setItem(`avatar_${user.id}`, dataUrl);
        window.dispatchEvent(new Event('avatar-updated'));
      }
    };
    reader.readAsDataURL(file);
  };

  const initials = form.name
    ? form.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
    : (user?.email?.[0] || 'U').toUpperCase();

  const addExpense = () => {
    if (!expenseForm.label || !expenseForm.amount) return;
    setFixedExpenses([...fixedExpenses, { ...expenseForm, amount: parseFloat(expenseForm.amount) }]);
    setExpenseForm({ label: '', amount: '', category: 'Rent' });
  };

  const removeExpense = (i) => setFixedExpenses(fixedExpenses.filter((_, idx) => idx !== i));

  const handleSave = async () => {
    setSaving(true);
    try {
      const { data } = await api.put('/api/profile', {
        ...form,
        monthly_income: parseFloat(form.monthly_income) || 0,
        savings_goal: parseFloat(form.savings_goal) || 0,
        fixed_expenses: fixedExpenses,
        onboarding_complete: true,
      });
      setProfile(data);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="profile-page">
      <div className="profile-layout">

        {/* Left column */}
        <div className="profile-left">
          <div className="profile-avatar-card">
            <div className="pf-avatar-wrap">
              <div className="pf-avatar" onClick={() => fileInputRef.current.click()}>
                {avatar
                  ? <img src={avatar} alt="avatar" className="pf-avatar-img" />
                  : <span className="pf-avatar-initials">{initials}</span>
                }
                <div className="pf-avatar-overlay">
                  <span>📷</span>
                </div>
              </div>
              <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarChange} />
            </div>
            <h2 className="pf-name">{form.name || 'Your Name'}</h2>
            <p className="pf-email">{user?.email}</p>
          </div>

          <div className="profile-section">
            <h3>Account</h3>
            <div className="profile-field">
              <label>Email</label>
              <input value={user?.email || ''} disabled className="pf-input disabled" />
            </div>
            <div className="profile-field" style={{ marginTop: '0.75rem' }}>
              <label>Name</label>
              <input
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                className="pf-input"
                placeholder="Your name"
              />
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="profile-right">
          <div className="profile-section">
            <h3>Financial Info</h3>
            <div className="profile-row">
              <div className="profile-field">
                <label>Currency</label>
                <select value={form.currency} onChange={e => setForm({ ...form, currency: e.target.value })} className="pf-select">
                  {CURRENCIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div className="profile-field">
                <label>Monthly Income</label>
                <input
                  type="number"
                  value={form.monthly_income}
                  onChange={e => setForm({ ...form, monthly_income: e.target.value })}
                  className="pf-input"
                  placeholder="e.g. 3000"
                  min="0"
                />
              </div>
              <div className="profile-field">
                <label>Monthly Savings Goal</label>
                <input
                  type="number"
                  value={form.savings_goal}
                  onChange={e => setForm({ ...form, savings_goal: e.target.value })}
                  className="pf-input"
                  placeholder="e.g. 600"
                  min="0"
                />
              </div>
            </div>
          </div>

          <div className="profile-section pf-fixed-section">
            <h3>Fixed Monthly Expenses</h3>
            <div className="pf-expense-form">
              <input
                type="text"
                placeholder="Label (e.g. Rent)"
                value={expenseForm.label}
                onChange={e => setExpenseForm({ ...expenseForm, label: e.target.value })}
                className="pf-input"
              />
              <input
                type="number"
                placeholder="Amount"
                value={expenseForm.amount}
                onChange={e => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                className="pf-input"
                min="0"
              />
              <select
                value={expenseForm.category}
                onChange={e => setExpenseForm({ ...expenseForm, category: e.target.value })}
                className="pf-select"
              >
                {EXPENSE_CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
              <button className="pf-add-btn" onClick={addExpense}>Add</button>
            </div>

            {fixedExpenses.length > 0 ? (
              <ul className="pf-expense-list">
                {fixedExpenses.map((e, i) => (
                  <li key={i}>
                    <span className="pf-exp-label">{e.label}</span>
                    <span className="pf-exp-cat">{e.category}</span>
                    <span className="pf-exp-amount">{form.currency} {e.amount.toFixed(2)}</span>
                    <button className="pf-remove" onClick={() => removeExpense(i)}>✕</button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="pf-empty">No fixed expenses added yet.</p>
            )}
          </div>

          <button className="pf-save-btn" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : saved ? '✓ Saved!' : 'Save Changes'}
          </button>
        </div>

      </div>
    </div>
  );
}
