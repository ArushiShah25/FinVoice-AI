const express = require('express');
const router = express.Router();
const { supabase } = require('../config/supabase');
const { protect } = require('../middleware/auth');

router.post('/', protect, async (req, res) => {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const lastMonth = month === 1 ? 12 : month - 1;
  const lastYear = month === 1 ? year - 1 : year;
  const m = String(month).padStart(2, '0');
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const nm = String(nextMonth).padStart(2, '0');
  const monthStart = `${year}-${m}-01`;
  const monthEnd = `${nextYear}-${nm}-01`;

  const results = { budgets_carried: 0, expenses_logged: 0, income_logged: false };

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', req.user.id)
    .single();

  // 1. Auto-carry budgets from last month if none exist for current month
  const { data: currentBudgets } = await supabase
    .from('budgets').select('id')
    .eq('user_id', req.user.id).eq('month', month).eq('year', year);

  if (!currentBudgets || currentBudgets.length === 0) {
    const { data: lastMonthBudgets } = await supabase
      .from('budgets').select('category, limit')
      .eq('user_id', req.user.id).eq('month', lastMonth).eq('year', lastYear);

    if (lastMonthBudgets?.length > 0) {
      await supabase.from('budgets').insert(
        lastMonthBudgets.map(b => ({ user_id: req.user.id, category: b.category, limit: b.limit, month, year }))
      );
      results.budgets_carried = lastMonthBudgets.length;
    }
  }

  // Check existing fixed transactions this month (both income + expenses)
  const { data: existing } = await supabase
    .from('transactions').select('description')
    .eq('user_id', req.user.id)
    .ilike('description', '[Fixed]%')
    .gte('date', monthStart).lt('date', monthEnd);

  const existingDescriptions = new Set((existing || []).map(t => t.description));

  const toInsert = [];

  // 2. Log monthly income as a transaction
  const incomeLabel = '[Fixed] Monthly Income';
  const monthlyIncome = profile?.monthly_income || 0;
  if (monthlyIncome > 0 && !existingDescriptions.has(incomeLabel)) {
    toInsert.push({
      user_id: req.user.id,
      type: 'income',
      amount: monthlyIncome,
      category: 'Salary',
      description: incomeLabel,
      date: monthStart,
    });
    results.income_logged = true;
  }

  // 3. Log fixed expenses as transactions
  const fixedExpenses = profile?.fixed_expenses || [];
  for (const e of fixedExpenses) {
    const label = `[Fixed] ${e.label}`;
    if (!existingDescriptions.has(label)) {
      toInsert.push({
        user_id: req.user.id,
        type: 'expense',
        amount: e.amount,
        category: e.category,
        description: label,
        date: monthStart,
      });
      results.expenses_logged++;
    }
  }

  if (toInsert.length > 0) {
    const { error } = await supabase.from('transactions').insert(toInsert);
    if (error) return res.status(500).json({ message: error.message });
  }

  res.json(results);
});

module.exports = router;
