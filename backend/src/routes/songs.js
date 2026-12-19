const express = require('express');
const fs = require('fs');
const path = require('path');
const { readDb } = require('../config/db');

const router = express.Router();
const MEDIA_DIR = path.resolve(__dirname, '../../media');

const DEMO_YOUTUBE_SONGS = [
  {
    trackId: 'jfKfPfyJRdk',
    sourceType: 'youtube',
    title: 'lofi hip hop radio - beats to relax/study to',
    artist: 'Lofi Girl',
    thumbnailUrl: 'https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg',
    duration: 'LIVE',
    downloadable: false,
  },
  {
    trackId: '5qap5aO4i9A',
    sourceType: 'youtube',
    title: 'Chill Lofi Beats Mix',
    artist: 'Lofi Channel',
    thumbnailUrl: 'https://i.ytimg.com/vi/5qap5aO4i9A/hqdefault.jpg',
    duration: '1:00:00',
    downloadable: false,
  },
  {
    trackId: 'DWcJFNfaw9c',
    sourceType: 'youtube',
    title: 'Ambient Study Music to Concentrate',
    artist: 'Quiet Quest',
    thumbnailUrl: 'https://i.ytimg.com/vi/DWcJFNfaw9c/hqdefault.jpg',
    duration: '45:12',
    downloadable: false,
  },
  {
    trackId: 'rUxyKA_-grg',
    sourceType: 'youtube',
    title: 'Sleep & Relaxing Instrumental Radio',
    artist: 'Lofi Girl',
    thumbnailUrl: 'https://i.ytimg.com/vi/rUxyKA_-grg/hqdefault.jpg',
    duration: 'LIVE',
    downloadable: false,
  },
];

function parseIsoDuration(iso) {
  if (!iso || typeof iso !== 'string') return '';
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return '';
  const h = Number(match[1] || 0);
  const m = Number(match[2] || 0);
  const s = Number(match[3] || 0);
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

function buildBaseUrl(req) {
  return `${req.protocol}://${req.get('host')}`;
}

function getLocalMp3Songs(req, queryFilter = '') {
  const db = readDb();
  const rows = [...db.mp3_tracks].sort((a, b) => a.id - b.id);
  const baseUrl = buildBaseUrl(req);
  const q = queryFilter.trim().toLowerCase();

  return rows
    .filter((row) => {
      if (!q) return true;
      return (
        row.title.toLowerCase().includes(q) ||
        row.artist.toLowerCase().includes(q)
      );
    })
    .map((row) => ({
      trackId: `mp3-${row.id}`,
      sourceType: 'mp3',
      title: row.title,
      artist: row.artist,
      thumbnailUrl: row.thumbnail_url,
      audioUrl: `${baseUrl}/api/songs/mp3/${encodeURIComponent(row.filename)}/download`,
      filename: row.filename,
      duration: row.duration,
      downloadable: true,
    }));
}

async function fetchYouTubeDurations(videoIds, apiKey) {
  if (!videoIds.length) return {};
  const url = new URL('https://www.googleapis.com/youtube/v3/videos');
  url.searchParams.set('part', 'contentDetails');
  url.searchParams.set('id', videoIds.join(','));
  url.searchParams.set('key', apiKey);

  const resp = await fetch(url);
  if (!resp.ok) return {};
  const data = await resp.json();
  const map = {};
  for (const item of data.items || []) {
    map[item.id] = parseIsoDuration(item.contentDetails?.duration);
  }
  return map;
}

router.get('/mp3', (req, res) => {
  try {
    const tracks = getLocalMp3Songs(req);
    return res.json({ tracks });
  } catch (err) {
    console.error('List MP3 tracks error:', err);
    return res.status(500).json({ error: 'Failed to load MP3 tracks' });
  }
});

router.get('/mp3/:filename/download', (req, res) => {
  const safeName = path.basename(req.params.filename || '');
  if (!safeName.endsWith('.mp3')) {
    return res.status(400).json({ error: 'Invalid MP3 filename' });
  }
  const filePath = path.join(MEDIA_DIR, safeName);
  if (!filePath.startsWith(MEDIA_DIR) || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'MP3 file not found' });
  }
  res.setHeader('Content-Type', 'audio/mpeg');
  return res.download(filePath, safeName);
});

router.get('/trending', async (req, res) => {
  try {
    const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
    const mp3Tracks = getLocalMp3Songs(req);

    if (!apiKey) {
      return res.json({
        apiConfigured: false,
        youtubeTracks: DEMO_YOUTUBE_SONGS,
        mp3Tracks,
      });
    }

    const url = new URL('https://www.googleapis.com/youtube/v3/videos');
    url.searchParams.set('part', 'snippet,contentDetails');
    url.searchParams.set('chart', 'mostPopular');
    url.searchParams.set('videoCategoryId', '10');
    url.searchParams.set('regionCode', 'IN');
    url.searchParams.set('maxResults', '15');
    url.searchParams.set('key', apiKey);

    const ytResp = await fetch(url);
    if (!ytResp.ok) {
      const detail = await ytResp.text();
      console.error('YouTube trending API error:', detail);
      return res.json({
        apiConfigured: true,
        youtubeError: 'YouTube API request failed; showing fallback tracks',
        youtubeTracks: DEMO_YOUTUBE_SONGS,
        mp3Tracks,
      });
    }

    const ytData = await ytResp.json();
    const youtubeTracks = (ytData.items || []).map((item) => ({
      trackId: item.id,
      sourceType: 'youtube',
      title: item.snippet?.title || 'Untitled Song',
      artist: item.snippet?.channelTitle || 'YouTube Music',
      thumbnailUrl:
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,
      duration: parseIsoDuration(item.contentDetails?.duration),
      downloadable: false,
    }));

    return res.json({
      apiConfigured: true,
      youtubeTracks,
      mp3Tracks,
    });
  } catch (err) {
    console.error('Trending songs error:', err);
    return res.status(500).json({ error: 'Failed to load trending songs' });
  }
});

router.get('/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.status(400).json({ error: 'Search query q is required' });
    }

    const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
    const mp3Tracks = getLocalMp3Songs(req, q);

    if (!apiKey) {
      const filteredDemo = DEMO_YOUTUBE_SONGS.filter(
        (s) =>
          s.title.toLowerCase().includes(q.toLowerCase()) ||
          s.artist.toLowerCase().includes(q.toLowerCase())
      );
      return res.json({
        apiConfigured: false,
        message: 'Add YOUTUBE_API_KEY in backend/.env to search all live YouTube songs.',
        tracks: [...mp3Tracks, ...(filteredDemo.length ? filteredDemo : DEMO_YOUTUBE_SONGS)],
      });
    }

    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('type', 'video');
    url.searchParams.set('videoCategoryId', '10');
    url.searchParams.set('videoEmbeddable', 'true');
    url.searchParams.set('maxResults', '15');
    url.searchParams.set('q', q);
    url.searchParams.set('key', apiKey);

    const ytResp = await fetch(url);
    if (!ytResp.ok) {
      const detail = await ytResp.text();
      return res.status(502).json({ error: 'YouTube search failed', detail });
    }

    const ytData = await ytResp.json();
    const items = ytData.items || [];
    const videoIds = items.map((i) => i.id?.videoId).filter(Boolean);
    const durations = await fetchYouTubeDurations(videoIds, apiKey);

    const youtubeTracks = items
      .filter((item) => item.id?.videoId)
      .map((item) => {
        const videoId = item.id.videoId;
        return {
          trackId: videoId,
          sourceType: 'youtube',
          title: item.snippet?.title || 'Untitled Song',
          artist: item.snippet?.channelTitle || 'YouTube',
          thumbnailUrl:
            item.snippet?.thumbnails?.high?.url ||
            item.snippet?.thumbnails?.medium?.url ||
            `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          duration: durations[videoId] || '',
          downloadable: false,
        };
      });

    return res.json({
      apiConfigured: true,
      tracks: [...youtubeTracks, ...mp3Tracks],
    });
  } catch (err) {
    console.error('Search error:', err);
    return res.status(500).json({ error: 'Search request failed' });
  }
});

module.exports = router;
