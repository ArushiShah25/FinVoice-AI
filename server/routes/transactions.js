const express = require('express');
const { supabase } = require('../config/supabase');
const { protect } = require('../middleware/auth');

const router = express.Router();

// GET /api/transactions — get all for current user (optional ?month=&year=)
router.get('/', protect, async (req, res) => {
  const { month, year } = req.query;
  let query = supabase
    .from('transactions')
    .select('*')
    .eq('user_id', req.user.id)
    .order('date', { ascending: false });

  if (month && year) {
    const m = String(month).padStart(2, '0');
    const nextMonth = month == 12 ? 1 : Number(month) + 1;
    const nextYear = month == 12 ? Number(year) + 1 : year;
    const nm = String(nextMonth).padStart(2, '0');
    query = query.gte('date', `${year}-${m}-01`).lt('date', `${nextYear}-${nm}-01`);
  }

  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// POST /api/transactions
router.post('/', protect, async (req, res) => {
  const { type, amount, category, description, date } = req.body;
  const { data, error } = await supabase
    .from('transactions')
    .insert({ user_id: req.user.id, type, amount, category, description, date })
    .select()
    .single();

  if (error) return res.status(400).json({ message: error.message });
  res.status(201).json(data);
});

// PUT /api/transactions/:id
router.put('/:id', protect, async (req, res) => {
  const { type, amount, category, description, date } = req.body;
  const { data, error } = await supabase
    .from('transactions')
    .update({ type, amount, category, description, date })
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .select()
    .single();

  if (error) return res.status(400).json({ message: error.message });
  res.json(data);
});

// DELETE /api/transactions/:id
router.delete('/:id', protect, async (req, res) => {
  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.user.id);

  if (error) return res.status(400).json({ message: error.message });
  res.json({ message: 'Deleted' });
});

module.exports = router;
