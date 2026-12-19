const fs = require('fs');
const path = require('path');

const DATA_DIR = path.resolve(__dirname, '../../data');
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

function cloneDefaults() {
  return JSON.parse(JSON.stringify(DEFAULT_DB));
}

function ensureDbFile() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(cloneDefaults(), null, 2), 'utf8');
  }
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

function readDb() {
  ensureDbFile();
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  if (!raw.trim()) {
    return cloneDefaults();
  }
  return normalizeDb(JSON.parse(raw));
}

function writeDbSync(data) {
  ensureDbFile();
  const tempFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempFile, DB_FILE);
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
  ensureDbFile,
  readDb,
  updateDb,
  nextId,
};
