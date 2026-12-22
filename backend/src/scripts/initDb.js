const fs = require('fs');
const path = require('path');
const { DB_FILE, IS_READONLY_RUNTIME, updateDb } = require('../config/db');

const LEGACY_SAMPLE_FILENAMES = [
  'sunset-lofi-chords.mp3',
  'midnight-ambient-pulse.mp3',
  'morning-acoustic-breeze.mp3',
];

async function ensureSeededData() {
  // Skip filesystem mutations on read-only serverless runtimes (e.g. Vercel /var/task)
  if (!IS_READONLY_RUNTIME) {
    const mediaDir = path.resolve(__dirname, '../../media');
    try {
      fs.mkdirSync(mediaDir, { recursive: true });
    } catch (err) {
      if (err?.code !== 'EROFS' && err?.code !== 'EACCES') {
        throw err;
      }
    }

    // Remove previously seeded synthetic sample MP3 files (keeps any user-added MP3s intact)
    for (const filename of LEGACY_SAMPLE_FILENAMES) {
      const mp3Path = path.join(mediaDir, filename);
      if (fs.existsSync(mp3Path)) {
        try {
          fs.unlinkSync(mp3Path);
          console.log(`Removed sample MP3: ${filename}`);
        } catch (err) {
          if (err?.code !== 'EROFS' && err?.code !== 'EACCES') {
            console.error(`Failed to remove sample MP3 ${filename}:`, err.message || err);
          }
        }
      }
    }
  }

  await updateDb((db) => {
    const before = db.mp3_tracks.length;
    db.mp3_tracks = db.mp3_tracks.filter(
      (t) => !LEGACY_SAMPLE_FILENAMES.includes(t.filename)
    );
    if (db.mp3_tracks.length !== before) {
      console.log(`Removed ${before - db.mp3_tracks.length} sample MP3 record(s) from database.`);
    }
  });
}

if (require.main === module) {
  ensureSeededData()
    .then(() => {
      console.log(`JSON database initialized at ${DB_FILE}`);
      console.log('Legacy sample MP3 tracks removed.');
    })
    .catch((err) => {
      console.error('JSON database initialization failed:', err);
      process.exit(1);
    });
}

module.exports = { ensureSeededData };
