const fs = require('fs');
const os = require('os');
const path = require('path');

const BUNDLED_DATA_DIR = path.resolve(__dirname, '../../data');
const BUNDLED_DB_FILE = path.join(BUNDLED_DATA_DIR, 'db.json');

const IS_READONLY_RUNTIME = Boolean(
  process.env.VERCEL ||
  process.env.AWS_LAMBDA_FUNCTION_NAME ||
  process.env.NOW_REGION
);

const DATA_DIR = IS_READONLY_RUNTIME
  ? path.join(os.tmpdir(), 'songer-data')
  : BUNDLED_DATA_DIR;
const DB_FILE = path.join(DATA_DIR, 'db.json');

const DEFAULT_DB = {
  counters: {
    users: 0,
    playlists: 0,
    playlist_songs: 0,
    mp3_tracks: 0,
  },
  users: [],
  playlists: [],
  playlist_songs: [],
  mp3_tracks: [],
};

let writeQueue = Promise.resolve();
let memoryDb = null;
let useMemoryFallback = false;

function cloneDefaults() {
  return JSON.parse(JSON.stringify(DEFAULT_DB));
}

function normalizeDb(parsed) {
  const base = cloneDefaults();
  return {
    counters: {
      ...base.counters,
      ...(parsed?.counters || {}),
    },
    users: Array.isArray(parsed?.users) ? parsed.users : [],
    playlists: Array.isArray(parsed?.playlists) ? parsed.playlists : [],
    playlist_songs: Array.isArray(parsed?.playlist_songs) ? parsed.playlist_songs : [],
    mp3_tracks: Array.isArray(parsed?.mp3_tracks) ? parsed.mp3_tracks : [],
  };
}

function loadBundledDbSeed() {
  try {
    if (fs.existsSync(BUNDLED_DB_FILE)) {
      const raw = fs.readFileSync(BUNDLED_DB_FILE, 'utf8');
      if (raw.trim()) {
        return normalizeDb(JSON.parse(raw));
      }
    }
  } catch (err) {
    console.error('Could not read bundled db.json seed:', err.message || err);
  }
  return cloneDefaults();
}

function isReadOnlyFsError(err) {
  return err && (err.code === 'EROFS' || err.code === 'EACCES' || err.code === 'EPERM');
}

function ensureDbFile() {
  if (useMemoryFallback) {
    if (!memoryDb) {
      memoryDb = loadBundledDbSeed();
    }
    return;
  }

  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(DB_FILE)) {
      const initial = IS_READONLY_RUNTIME ? loadBundledDbSeed() : cloneDefaults();
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    }
  } catch (err) {
    if (isReadOnlyFsError(err)) {
      useMemoryFallback = true;
      if (!memoryDb) {
        memoryDb = loadBundledDbSeed();
      }
      console.warn('Filesystem is read-only; falling back to in-memory DB.');
      return;
    }
    throw err;
  }
}

function readDb() {
  ensureDbFile();
  if (useMemoryFallback) {
    return normalizeDb(JSON.parse(JSON.stringify(memoryDb)));
  }

  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    if (!raw.trim()) {
      return cloneDefaults();
    }
    return normalizeDb(JSON.parse(raw));
  } catch (err) {
    if (isReadOnlyFsError(err)) {
      useMemoryFallback = true;
      memoryDb = loadBundledDbSeed();
      return normalizeDb(JSON.parse(JSON.stringify(memoryDb)));
    }
    throw err;
  }
}

function writeDbSync(data) {
  ensureDbFile();
  if (useMemoryFallback) {
    memoryDb = normalizeDb(JSON.parse(JSON.stringify(data)));
    return;
  }

  try {
    const tempFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tempFile, DB_FILE);
  } catch (err) {
    if (isReadOnlyFsError(err)) {
      useMemoryFallback = true;
      memoryDb = normalizeDb(JSON.parse(JSON.stringify(data)));
      console.warn('Filesystem write blocked; switched to in-memory DB.');
      return;
    }
    throw err;
  }
}

function updateDb(mutator) {
  const task = writeQueue.then(async () => {
    const db = readDb();
    const result = await mutator(db);
    writeDbSync(db);
    return result;
  });

  writeQueue = task.catch(() => {});
  return task;
}

function nextId(db, collection) {
  db.counters[collection] = Number(db.counters[collection] || 0) + 1;
  return db.counters[collection];
}

module.exports = {
  DB_FILE,
  IS_READONLY_RUNTIME,
  ensureDbFile,
  readDb,
  updateDb,
  nextId,
};
