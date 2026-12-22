const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const express = require('express');
const cors = require('cors');
const { DB_FILE, IS_READONLY_RUNTIME, readDb } = require('./config/db');
const { ensureSeededData } = require('./scripts/initDb');
const authRoutes = require('./routes/auth');
const songRoutes = require('./routes/songs');
const playlistRoutes = require('./routes/playlists');

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json());

let initPromise = null;
function initOnce() {
  if (!initPromise) {
    initPromise = ensureSeededData().catch((err) => {
      console.error('Database initialization warning:', err.message || err);
    });
  }
  return initPromise;
}

app.use(async (_req, _res, next) => {
  await initOnce();
  next();
});

app.get('/', (_req, res) => {
  return res.json({
    ok: true,
    service: 'Songer API',
    health: '/api/health',
  });
});

app.get('/api/health', (_req, res) => {
  try {
    const db = readDb();
    return res.json({
      ok: true,
      database: 'json',
      file: DB_FILE,
      counts: {
        users: db.users.length,
        playlists: db.playlists.length,
        mp3Tracks: db.mp3_tracks.length,
      },
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/songs', songRoutes);
app.use('/api/playlists', playlistRoutes);

if (!IS_READONLY_RUNTIME) {
  initOnce().then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Songer API server listening on http://0.0.0.0:${PORT}`);
      console.log(`Using JSON database: ${DB_FILE}`);
    });
  });
}

module.exports = app;
