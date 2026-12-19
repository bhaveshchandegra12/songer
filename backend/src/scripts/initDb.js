const fs = require('fs');
const path = require('path');
const { DB_FILE, nextId, updateDb } = require('../config/db');

const SAMPLE_TRACKS = [
  {
    title: 'Sunset Lofi Chords (Offline MP3)',
    artist: 'Songer Studio',
    duration: '0:08',
    filename: 'sunset-lofi-chords.mp3',
    notes: [261.63, 329.63, 392.0, 493.88, 440.0, 392.0, 329.63, 293.66],
    thumbnail_url: 'https://picsum.photos/seed/songer1/400/400',
  },
  {
    title: 'Midnight Ambient Pulse (Offline MP3)',
    artist: 'Songer Studio',
    duration: '0:08',
    filename: 'midnight-ambient-pulse.mp3',
    notes: [220.0, 261.63, 329.63, 392.0, 329.63, 293.66, 246.94, 220.0],
    thumbnail_url: 'https://picsum.photos/seed/songer2/400/400',
  },
  {
    title: 'Morning Acoustic Breeze (Offline MP3)',
    artist: 'Songer Studio',
    duration: '0:08',
    filename: 'morning-acoustic-breeze.mp3',
    notes: [293.66, 369.99, 440.0, 587.33, 523.25, 440.0, 369.99, 293.66],
    thumbnail_url: 'https://picsum.photos/seed/songer3/400/400',
  },
];

/**
 * Generates a real, playable 8-second melodic MP3 using lamejs so that the
 * self-hosted MP3 download & offline playback features work out of the box.
 */
function generateSampleMp3(Mp3Encoder, outputPath, notes) {
  const sampleRate = 44100;
  const durationSeconds = 8;
  const totalSamples = sampleRate * durationSeconds;
  const samplesPerNote = Math.floor(totalSamples / notes.length);
  const pcm = new Int16Array(totalSamples);

  for (let i = 0; i < totalSamples; i += 1) {
    const noteIndex = Math.min(Math.floor(i / samplesPerNote), notes.length - 1);
    const freq = notes[noteIndex];
    const localSample = i % samplesPerNote;
    const envelope =
      Math.min(1, localSample / 1200) *
      Math.min(1, (samplesPerNote - localSample) / 2500);
    const wave =
      0.6 * Math.sin((2 * Math.PI * freq * i) / sampleRate) +
      0.25 * Math.sin((2 * Math.PI * (freq * 1.5) * i) / sampleRate);
    pcm[i] = Math.floor(wave * envelope * 14000);
  }

  const encoder = new Mp3Encoder(1, sampleRate, 128);
  const blockSize = 1152;
  const chunks = [];

  for (let i = 0; i < pcm.length; i += blockSize) {
    const slice = pcm.subarray(i, i + blockSize);
    const encoded = encoder.encodeBuffer(slice);
    if (encoded.length > 0) {
      chunks.push(Buffer.from(encoded));
    }
  }
  const flushed = encoder.flush();
  if (flushed.length > 0) {
    chunks.push(Buffer.from(flushed));
  }

  fs.writeFileSync(outputPath, Buffer.concat(chunks));
}

async function ensureSeededData() {
  const mediaDir = path.resolve(__dirname, '../../media');
  fs.mkdirSync(mediaDir, { recursive: true });

  const missingMp3 = SAMPLE_TRACKS.some(
    (t) => !fs.existsSync(path.join(mediaDir, t.filename))
  );

  if (missingMp3) {
    const { Mp3Encoder } = await import('@breezystack/lamejs');
    for (const track of SAMPLE_TRACKS) {
      const mp3Path = path.join(mediaDir, track.filename);
      if (!fs.existsSync(mp3Path)) {
        generateSampleMp3(Mp3Encoder, mp3Path, track.notes);
        console.log(`Generated sample MP3: ${track.filename}`);
      }
    }
  }

  await updateDb((db) => {
    for (const track of SAMPLE_TRACKS) {
      const existing = db.mp3_tracks.find((t) => t.filename === track.filename);
      if (existing) {
        existing.title = track.title;
        existing.artist = track.artist;
        existing.duration = track.duration;
        existing.thumbnail_url = track.thumbnail_url;
      } else {
        db.mp3_tracks.push({
          id: nextId(db, 'mp3_tracks'),
          title: track.title,
          artist: track.artist,
          duration: track.duration,
          thumbnail_url: track.thumbnail_url,
          filename: track.filename,
          created_at: new Date().toISOString(),
        });
      }
    }
  });
}

if (require.main === module) {
  ensureSeededData()
    .then(() => {
      console.log(`JSON database initialized at ${DB_FILE}`);
      console.log('Sample MP3 tracks seeded.');
    })
    .catch((err) => {
      console.error('JSON database initialization failed:', err);
      process.exit(1);
    });
}

module.exports = { ensureSeededData };
