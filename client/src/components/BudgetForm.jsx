import { useState } from 'react';
import { useFinance } from '../context/FinanceContext';

const CATEGORIES = ['Food','Rent','Entertainment','Transport','Shopping','Health','Education','Utilities','Savings','Other'];

export default function BudgetForm({ onSuccess, editBudget }) {
  const { saveBudget, month, year } = useFinance();
  const [form, setForm] = useState({
    category: editBudget?.category || 'Food',
    limit: editBudget?.limit || '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await saveBudget({ ...form, limit: parseFloat(form.limit), month, year });
      onSuccess?.();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <h3 style={{ marginBottom: '1rem', fontSize: '1rem' }}>{editBudget ? 'Edit Budget Limit' : 'Set Budget Limit'}</h3>
      <form onSubmit={handleSubmit}>
        <div className="grid-2" style={{ marginBottom: '1rem' }}>
          <div className="form-group">
            <label>Category</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Monthly Limit ($)</label>
            <input type="number" min="1" step="0.01" placeholder="0.00" value={form.limit}
              onChange={(e) => setForm({ ...form, limit: e.target.value })} required />
          </div>
        </div>
        <button className="btn-primary" type="submit" disabled={loading}>
          {loading ? 'Saving...' : 'Save Budget'}
        </button>
      </form>
    </div>
  );
}
