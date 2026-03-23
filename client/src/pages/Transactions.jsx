import { useEffect, useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import TransactionForm from '../components/TransactionForm';
import './Transactions.css';

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export default function Transactions() {
  const { transactions, fetchAll, deleteTransaction, loading, month, year, setMonth, setYear } = useFinance();
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState('all');

  useEffect(() => { fetchAll(month, year); }, [month, year]);

  const filtered = transactions.filter((t) => filter === 'all' || t.type === filter);

  const handleMonthChange = (e) => {
    const [y, m] = e.target.value.split('-');
    setYear(Number(y));
    setMonth(Number(m));
  };

  const monthValue = `${year}-${String(month).padStart(2, '0')}`;

  return (
    <div className="page">
      <div className="tx-page-header">
        <h2>Transactions</h2>
        <button className="btn-primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Cancel' : '+ Add Transaction'}
        </button>
      </div>

      {showForm && <TransactionForm onSuccess={() => { setShowForm(false); fetchAll(month, year); }} />}

      <div className="tx-filters card" style={{ marginBottom: '1rem' }}>
        <div className="form-group">
          <label>Month</label>
          <input type="month" value={monthValue} onChange={handleMonthChange} />
        </div>
        <div className="filter-tabs">
          {['all', 'income', 'expense'].map((f) => (
            <button key={f} className={`filter-tab ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        {loading ? <p style={{ color: 'var(--muted)' }}>Loading...</p>
          : filtered.length === 0 ? <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>No transactions found.</p>
          : (
          <div className="tx-list">
            {filtered.map((t) => (
              <div className="tx-row-full" key={t.id}>
                <div className="tx-left">
                  <span className={`badge badge-${t.type}`}>{t.type}</span>
                  <div>
                    <span className="tx-desc">{t.description || t.category}</span>
                    <span className="tx-meta">{t.category} · {new Date(t.date).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="tx-right">
                  <span className={`tx-amount ${t.type}`}>
                    {t.type === 'income' ? '+' : '-'}${t.amount.toFixed(2)}
                  </span>
                  <button className="btn-danger" onClick={() => deleteTransaction(t.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
