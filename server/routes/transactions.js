const express = require('express');
const supabase = require('../config/supabase');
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
    const start = new Date(year, month - 1, 1).toISOString();
    const end = new Date(year, month, 1).toISOString();
    query = query.gte('date', start).lt('date', end);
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
