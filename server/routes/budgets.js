const express = require('express');
const { supabase } = require('../config/supabase');
const { protect } = require('../middleware/auth');

const router = express.Router();

// GET /api/budgets?month=&year=
router.get('/', protect, async (req, res) => {
  const { month, year } = req.query;
  const { data, error } = await supabase
    .from('budgets')
    .select('*')
    .eq('user_id', req.user.id)
    .eq('month', month)
    .eq('year', year);

  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// POST /api/budgets — create or update
router.post('/', protect, async (req, res) => {
  const { category, limit, month, year } = req.body;
  const { data, error } = await supabase
    .from('budgets')
    .upsert(
      { user_id: req.user.id, category, limit, month, year },
      { onConflict: 'user_id,category,month,year' }
    )
    .select()
    .single();

  if (error) return res.status(400).json({ message: error.message });
  res.status(201).json(data);
});

// POST /api/budgets/carry-forward — copy last month's budgets to current month
router.post('/carry-forward', protect, async (req, res) => {
  const { month, year } = req.body;

  // Compute previous month
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear  = month === 1 ? year - 1 : year;

  const { data: prevBudgets, error: fetchErr } = await supabase
    .from('budgets')
    .select('category, limit')
    .eq('user_id', req.user.id)
    .eq('month', prevMonth)
    .eq('year', prevYear);

  if (fetchErr) return res.status(500).json({ message: fetchErr.message });
  if (!prevBudgets || prevBudgets.length === 0)
    return res.status(404).json({ message: 'No budgets found for previous month' });

  const rows = prevBudgets.map(b => ({
    user_id: req.user.id,
    category: b.category,
    limit: b.limit,
    month,
    year,
  }));

  const { data, error } = await supabase
    .from('budgets')
    .upsert(rows, { onConflict: 'user_id,category,month,year' })
    .select();

  if (error) return res.status(400).json({ message: error.message });
  res.status(201).json(data);
});

// DELETE /api/budgets/:id
router.delete('/:id', protect, async (req, res) => {
  const { error } = await supabase
    .from('budgets')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.user.id);

  if (error) return res.status(400).json({ message: error.message });
  res.json({ message: 'Deleted' });
});

module.exports = router;
