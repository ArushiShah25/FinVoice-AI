import { createContext, useContext, useState, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const FinanceContext = createContext(null);

export function FinanceProvider({ children }) {
  const now = new Date();
  const { user } = useAuth();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(false);

  const runAutoPopulate = useCallback(async () => {
    const key = `autoPopulated_${user?.id}`;
    const currentPeriod = `${now.getFullYear()}-${now.getMonth() + 1}`;
    if (localStorage.getItem(key) === currentPeriod) return;
    try {
      await api.post('/api/auto-populate');
      localStorage.setItem(key, currentPeriod);
    } catch (err) {
      console.error('Auto-populate failed:', err);
    }
  }, [user?.id]);

  const fetchAll = useCallback(async (m = month, y = year) => {
    setLoading(true);
    await runAutoPopulate();
    try {
      const [txRes, budRes] = await Promise.all([
        api.get(`/api/transactions?month=${m}&year=${y}`),
        api.get(`/api/budgets?month=${m}&year=${y}`),
      ]);
      setTransactions(txRes.data);
      setBudgets(budRes.data);
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  const addTransaction = async (form) => {
    const { data } = await api.post('/api/transactions', form);
    setTransactions((prev) => [data, ...prev]);
  };

  const updateTransaction = async (id, form) => {
    const { data } = await api.put(`/api/transactions/${id}`, form);
    setTransactions((prev) => prev.map((t) => t.id === id ? data : t));
  };

  const deleteTransaction = async (id) => {
    await api.delete(`/api/transactions/${id}`);
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  const saveBudget = async (form) => {
    const { data } = await api.post('/api/budgets', form);
    setBudgets((prev) => {
      const exists = prev.findIndex((b) => b.id === data.id);
      if (exists >= 0) { const next = [...prev]; next[exists] = data; return next; }
      return [...prev, data];
    });
  };

  const deleteBudget = async (id) => {
    await api.delete(`/api/budgets/${id}`);
    setBudgets((prev) => prev.filter((b) => b.id !== id));
  };

  // Derived stats
  const totalIncome = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const netSavings = totalIncome - totalExpenses;

  const spendingByCategory = transactions
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => {
      acc[t.category] = (acc[t.category] || 0) + t.amount;
      return acc;
    }, {});

  return (
    <FinanceContext.Provider value={{
      month, year, setMonth, setYear,
      transactions, budgets, loading,
      fetchAll, addTransaction, updateTransaction, deleteTransaction, saveBudget, deleteBudget,
      totalIncome, totalExpenses, netSavings, spendingByCategory,
    }}>
      {children}
    </FinanceContext.Provider>
  );
}

export const useFinance = () => useContext(FinanceContext);
