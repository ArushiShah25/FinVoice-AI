const express = require('express');
const { supabase, supabaseAuth } = require('../config/supabase');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body;
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    user_metadata: { name },
    email_confirm: true,
  });

  if (error) return res.status(400).json({ message: error.message });
  res.status(201).json({ user: data.user });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const { data, error } = await supabaseAuth.auth.signInWithPassword({ email, password });

  if (error) return res.status(401).json({ message: error.message });
  res.json({ user: data.user, session: data.session });
});

// POST /api/auth/refresh
router.post('/refresh', async (req, res) => {
  const { refresh_token } = req.body;
  if (!refresh_token) return res.status(400).json({ message: 'Refresh token required' });
  const { data, error } = await supabaseAuth.auth.refreshSession({ refresh_token });
  if (error) return res.status(401).json({ message: error.message });
  res.json({ session: data.session });
});

module.exports = router;
