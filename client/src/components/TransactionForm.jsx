import { useState, useEffect } from 'react';
import { useFinance } from '../context/FinanceContext';

const EXPENSE_CATS = ['Food','Rent','Entertainment','Transport','Shopping','Health','Education','Utilities','Savings','Other'];
const INCOME_CATS = ['Salary','Freelance','Investment','Other'];

export default function TransactionForm({ onSuccess, editTransaction }) {
  const { addTransaction, updateTransaction } = useFinance();
  const [form, setForm] = useState({
    type: 'expense', amount: '', category: 'Food', description: '', date: new Date().toISOString().split('T')[0],
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (editTransaction) {
      setForm({
        type: editTransaction.type,
        amount: String(editTransaction.amount),
        category: editTransaction.category,
        description: editTransaction.description || '',
        date: editTransaction.date.split('T')[0],
      });
    }
  }, [editTransaction]);

  const categories = form.type === 'expense' ? EXPENSE_CATS : INCOME_CATS;

  const handleTypeChange = (type) => {
    setForm({ ...form, type, category: type === 'expense' ? 'Food' : 'Salary' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editTransaction) {
        await updateTransaction(editTransaction.id, { ...form, amount: parseFloat(form.amount) });
      } else {
        await addTransaction({ ...form, amount: parseFloat(form.amount) });
      }
      onSuccess?.();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <h3 style={{ marginBottom: '1rem', fontSize: '1rem' }}>
        {editTransaction ? 'Edit Transaction' : 'New Transaction'}
      </h3>
      <form onSubmit={handleSubmit}>
        <div className="grid-2" style={{ marginBottom: '1rem' }}>
          <div className="form-group">
            <label>Type</label>
            <select value={form.type} onChange={(e) => handleTypeChange(e.target.value)}>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </div>
          <div className="form-group">
            <label>Amount ($)</label>
            <input type="number" min="0.01" step="0.01" placeholder="0.00" value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
          </div>
          <div className="form-group">
            <label>Category</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Date</label>
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
          </div>
        </div>
        <div className="form-group" style={{ marginBottom: '1rem' }}>
          <label>Description (optional)</label>
          <input placeholder="e.g. Grocery run" value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <button className="btn-primary" type="submit" disabled={loading}>
          {loading ? 'Saving...' : editTransaction ? 'Update Transaction' : 'Add Transaction'}
        </button>
      </form>
    </div>
  );
}
