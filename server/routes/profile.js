const express = require('express');
const router = express.Router();
const { supabase } = require('../config/supabase');
const { protect } = require('../middleware/auth');

// GET /api/profile
router.get('/', protect, async (req, res) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', req.user.id)
    .single();

  if (error && error.code !== 'PGRST116') {
    return res.status(500).json({ message: error.message });
  }

  res.json(data || null);
});

// PUT /api/profile
router.put('/', protect, async (req, res) => {
  const { name, monthly_income, savings_goal, currency, fixed_expenses, onboarding_complete } = req.body;

  const { data, error } = await supabase
    .from('profiles')
    .upsert({
      user_id: req.user.id,
      name,
      monthly_income,
      savings_goal,
      currency,
      fixed_expenses,
      onboarding_complete,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' })
    .select()
    .single();

  if (error) return res.status(500).json({ message: error.message });

  res.json(data);
});

module.exports = router;
