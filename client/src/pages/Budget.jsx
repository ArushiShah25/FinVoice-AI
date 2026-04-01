import { useEffect, useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import BudgetForm from '../components/BudgetForm';
import { formatMonthYear } from '../utils/date';
import './Budget.css';

export default function Budget() {
  const { budgets, fetchAll, deleteBudget, spendingByCategory, loading, month, year } = useFinance();
  const [showForm, setShowForm] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);

  useEffect(() => { fetchAll(month, year); }, [month, year]);

  const handleSuccess = () => { setShowForm(false); setEditingBudget(null); fetchAll(month, year); };

  return (
    <div className="page">
      <div className="budget-header">
        <div>
          <h2>Budget</h2>
          <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
            {formatMonthYear(new Date(year, month - 1))}
          </p>
        </div>
        <button className="btn-primary" onClick={() => { setShowForm((v) => !v); setEditingBudget(null); }}>
          {showForm && !editingBudget ? 'Cancel' : '+ Set Budget'}
        </button>
      </div>

      {(showForm || editingBudget) && (
        <BudgetForm editBudget={editingBudget} onSuccess={handleSuccess} />
      )}

      {loading ? <p style={{ color: 'var(--muted)' }}>Loading...</p>
        : budgets.length === 0
          ? <div className="card"><p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>No budgets set for this month. Add one above.</p></div>
          : (
          <div className="budget-list">
            {budgets.map((b) => {
              const spent = spendingByCategory[b.category] || 0;
              const pct = Math.min((spent / b.limit) * 100, 100);
              const over = spent > b.limit;
              return (
                <div className="card budget-card" key={b.id}>
                  <div className="budget-card-header">
                    <div>
                      <span className="budget-cat">{b.category}</span>
                      <span className="budget-amounts">
                        <span style={{ color: over ? 'var(--danger)' : 'var(--text)' }}>${spent.toFixed(2)}</span>
                        <span style={{ color: 'var(--muted)' }}> / ${b.limit.toFixed(2)}</span>
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn-secondary" onClick={() => { setEditingBudget(b); setShowForm(false); }}>Edit</button>
                      <button className="btn-danger" onClick={() => deleteBudget(b.id)}>Remove</button>
                    </div>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${pct}%`, background: over ? 'var(--danger)' : pct > 80 ? 'var(--warning)' : 'var(--primary)' }} />
                  </div>
                  <div className="budget-footer">
                    <span style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>{pct.toFixed(0)}% used</span>
                    {over
                      ? <span style={{ color: 'var(--danger)', fontSize: '0.8rem' }}>Over by ${(spent - b.limit).toFixed(2)}</span>
                      : <span style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>${(b.limit - spent).toFixed(2)} remaining</span>
                    }
                  </div>
                </div>
              );
            })}
          </div>
        )}
    </div>
  );
}
