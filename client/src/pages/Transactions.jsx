import { useEffect, useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import TransactionForm from '../components/TransactionForm';
import { formatDate, parseDate } from '../utils/date';
import './Transactions.css';

const CATEGORY_ICON = {
  Food: '🍔',
  Shopping: '🛍️',
  Transport: '🚗',
  Entertainment: '🎬',
  Rent: '🏠',
  Utilities: '💡',
  Health: '💊',
  Travel: '✈️',
  Education: '📚',
  Salary: '💰',
  Savings: '💵',
  Investment: '📈',
  Other: '📦',
};

const CATEGORY_COLOR = {
  Food: '#f97316',
  Shopping: '#ec4899',
  Transport: '#3b82f6',
  Entertainment: '#8b5cf6',
  Rent: '#ef4444',
  Utilities: '#f59e0b',
  Health: '#10b981',
  Travel: '#06b6d4',
  Education: '#6366f1',
  Salary: '#22c55e',
  Savings: '#14b8a6',
  Investment: '#a855f7',
  Other: '#94a3b8',
};

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function CalendarView({ transactions, year, month, selectedDay, onSelectDay }) {
  const firstDay = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();

  // Map day-of-month → list of transactions
  const txByDay = {};
  transactions.forEach((t) => {
    const d = parseDate(t.date).getDate();
    if (!txByDay[d]) txByDay[d] = [];
    txByDay[d].push(t);
  });

  const cells = [];
  // Empty cells before first day
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() + 1 === month;

  return (
    <div className="tx-calendar">
      <div className="tx-cal-grid-header">
        {DAYS.map((d) => (
          <div key={d} className="tx-cal-day-label">
            <span className="day-full">{d}</span>
            <span className="day-short">{d[0]}</span>
          </div>
        ))}
      </div>
      <div className="tx-cal-grid">
        {cells.map((day, i) => {
          if (!day) return <div key={`e-${i}`} className="tx-cal-cell empty" />;
          const dayTx = txByDay[day] || [];
          const isToday = isCurrentMonth && day === today.getDate();
          const isSelected = day === selectedDay;
          const totalExpense = dayTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
          const totalIncome = dayTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
          // Unique categories → colored dots (max 4)
          const dots = [...new Map(dayTx.map(t => [t.category, CATEGORY_COLOR[t.category] || '#94a3b8'])).values()].slice(0, 4);
          return (
            <div
              key={day}
              className={`tx-cal-cell${isToday ? ' today' : ''}${isSelected ? ' selected' : ''}${dayTx.length ? ' has-tx' : ''}`}
              onClick={() => onSelectDay(isSelected ? null : day)}
            >
              <span className="tx-cal-date">{day}</span>
              {dayTx.length > 0 && (
                <div className="tx-cal-center">
                  <div className="tx-cal-amount">
                    {totalExpense > 0 && <span className="tx-cal-amt-exp">-${Math.round(totalExpense)}</span>}
                    {totalIncome > 0 && <span className="tx-cal-amt-inc">+${Math.round(totalIncome)}</span>}
                  </div>
                  {dots.length > 0 && (
                    <div className="tx-cal-dots">
                      {dots.map((color, idx) => (
                        <span key={idx} className="tx-cal-dot" style={{ background: color }} />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Transactions() {
  const { transactions, fetchAll, deleteTransaction, loading, month, year, setMonth, setYear } = useFinance();
  const [showForm, setShowForm] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [filter, setFilter] = useState('all');
  const [selectedDay, setSelectedDay] = useState(null);
  const [search, setSearch] = useState('');

  useEffect(() => { fetchAll(month, year); setSelectedDay(null); }, [month, year]);

  const handlePrevMonth = () => {
    if (month === 1) { setMonth(12); setYear(year - 1); }
    else setMonth(month - 1);
  };
  const handleNextMonth = () => {
    if (month === 12) { setMonth(1); setYear(year + 1); }
    else setMonth(month + 1);
  };

  const q = search.trim().toLowerCase();
  const filtered = transactions.filter((t) => {
    const typeMatch = filter === 'all' || t.type === filter;
    const dayMatch = !selectedDay || parseDate(t.date).getDate() === selectedDay;
    const searchMatch = !q ||
      t.description?.toLowerCase().includes(q) ||
      t.category?.toLowerCase().includes(q) ||
      String(t.amount).includes(q);
    return typeMatch && dayMatch && searchMatch;
  });

  return (
    <div className="page">
      <div className="tx-page-header">
        <h2>Transactions</h2>
        <button className="btn-primary" onClick={() => { setShowForm((v) => !v); setEditingTransaction(null); }}>
          {showForm && !editingTransaction ? 'Cancel' : '+ Add Transaction'}
        </button>
      </div>

      {(showForm || editingTransaction) && (
        <TransactionForm
          editTransaction={editingTransaction}
          onSuccess={() => { setShowForm(false); setEditingTransaction(null); fetchAll(month, year); }}
        />
      )}

      {/* Calendar card */}
      <div className="card tx-calendar-card">
        <div className="tx-cal-nav">
          <button className="tx-cal-nav-btn" onClick={handlePrevMonth}>‹</button>
          <span className="tx-cal-month-label">{MONTHS[month - 1]} {year}</span>
          <button className="tx-cal-nav-btn" onClick={handleNextMonth}>›</button>
        </div>
        {loading ? <p style={{ color: 'var(--muted)', padding: '2rem', textAlign: 'center' }}>Loading...</p> : (
          <CalendarView
            transactions={transactions}
            year={year}
            month={month}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
          />
        )}
      </div>

      {/* Filter bar */}
      <div className="tx-filter-bar">
        <div className="tx-search-wrap">
          <span className="tx-search-icon">🔍</span>
          <input
            className="tx-search"
            type="text"
            placeholder="Search by description, category or amount..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button className="tx-search-clear" onClick={() => setSearch('')}>×</button>
          )}
        </div>

        <div className="tx-filter-right">
          {selectedDay && (
            <span className="tx-day-chip">
              {MONTHS[month - 1]} {selectedDay}
              <button onClick={() => setSelectedDay(null)}>×</button>
            </span>
          )}
          <div className="filter-tabs">
            {['all', 'income', 'expense'].map((f) => (
              <button key={f} className={`filter-tab ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Transaction list */}
      <div className="card">
        {loading ? <p style={{ color: 'var(--muted)' }}>Loading...</p>
          : filtered.length === 0
          ? <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>No transactions found.</p>
          : (
            <div className="tx-list">
              {filtered.map((t) => (
                <div className="tx-row-full" key={t.id}>
                  <div className="tx-left">
                    <div className="tx-icon-circle">
                      {CATEGORY_ICON[t.category] || '📦'}
                    </div>
                    <div>
                      <span className="tx-desc">{t.description || t.category}</span>
                      <span className="tx-meta">{t.category} · {formatDate(t.date)}</span>
                    </div>
                  </div>
                  <div className="tx-right">
                    <span className={`tx-amount ${t.type}`}>
                      {t.type === 'income' ? '+' : '-'}${t.amount.toFixed(2)}
                    </span>
                    <button className="btn-secondary" onClick={() => { setEditingTransaction(t); setShowForm(false); }}>Edit</button>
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
