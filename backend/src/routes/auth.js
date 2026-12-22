const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { nextId, readDb, updateDb } = require('../config/db');
const { authRequired } = require('../middleware/auth');

const router = express.Router();

function normalizeMobile(raw) {
  return String(raw || '').replace(/[^\d+]/g, '').trim();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidMobile(mobile) {
  const digits = mobile.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function getJwtSecret() {
  const secret = (process.env.JWT_SECRET || '').trim();
  if (!secret) {
    throw new Error('Server misconfigured: JWT_SECRET environment variable is missing');
  }
  return secret;
}

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      mobile: user.mobile,
      name: user.name,
    },
    getJwtSecret(),
    { expiresIn: '30d' }
  );
}

router.post('/register', async (req, res) => {
  try {
    const body = req.body || {};
    const name = String(body.name || '').trim() || 'Music Lover';
    const mobile = normalizeMobile(body.mobile);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!isValidMobile(mobile)) {
      return res.status(400).json({ error: 'Valid mobile number (10-15 digits) is required' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Valid email address is required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    // Fail before writing user if JWT_SECRET is missing
    getJwtSecret();

    const passwordHash = await bcrypt.hash(password, 10);

    const outcome = await updateDb((db) => {
      const existing = db.users.find((u) => u.email === email || u.mobile === mobile);
      if (existing) {
        const conflict = existing.email === email ? 'Email' : 'Mobile number';
        return { conflict };
      }

      const newUser = {
        id: nextId(db, 'users'),
        name,
        mobile,
        email,
        password_hash: passwordHash,
        created_at: new Date().toISOString(),
      };
      db.users.push(newUser);

      return {
        user: {
          id: newUser.id,
          name: newUser.name,
          mobile: newUser.mobile,
          email: newUser.email,
        },
      };
    });

    if (outcome.conflict) {
      return res.status(409).json({ error: `${outcome.conflict} is already registered` });
    }

    const token = signToken(outcome.user);
    return res.status(201).json({ token, user: outcome.user });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: err.message || 'Registration failed' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const body = req.body || {};
    const rawIdentifier = body.identifier || body.email || body.mobile || '';
    const identifier = String(rawIdentifier).trim();
    const password = String(body.password || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Mobile/Email and password are required' });
    }

    getJwtSecret();

    const isEmail = identifier.includes('@');
    const lookupValue = isEmail ? identifier.toLowerCase() : normalizeMobile(identifier);

    const db = readDb();
    const userRow = db.users.find((u) =>
      isEmail ? u.email === lookupValue : u.mobile === lookupValue
    );

    if (!userRow) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const ok = await bcrypt.compare(password, userRow.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = {
      id: userRow.id,
      name: userRow.name,
      mobile: userRow.mobile,
      email: userRow.email,
    };
    const token = signToken(user);

    return res.json({ token, user });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: err.message || 'Login failed' });
  }
});

router.get('/me', authRequired, (req, res) => {
  try {
    const db = readDb();
    const userRow = db.users.find((u) => u.id === req.user.id);
    if (!userRow) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({
      user: {
        id: userRow.id,
        name: userRow.name,
        mobile: userRow.mobile,
        email: userRow.email,
        created_at: userRow.created_at,
      },
    });
  } catch (err) {
    console.error('Auth me error:', err);
    return res.status(500).json({ error: 'Failed to load profile' });
  }
});

module.exports = router;
