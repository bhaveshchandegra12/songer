const express = require('express');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const path = require('path');
const { readDb } = require('../config/db');

const router = express.Router();
const MEDIA_DIR = path.resolve(__dirname, '../../media');
const CACHE_TTL_MS = 10 * 60 * 1000;

let trendingCache = { timestamp: 0, tracks: [] };
let latestCache = { timestamp: 0, tracks: [] };
const playlistRecCache = new Map();

function getOptionalUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token || !process.env.JWT_SECRET) return null;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    return {
      id: payload.id,
      email: payload.email,
      mobile: payload.mobile,
      name: payload.name,
    };
  } catch {
    return null;
  }
}

function getUserPlaylistSongs(userId) {
  if (!userId) return [];
  const db = readDb();
  const userPlaylistIds = new Set(
    db.playlists.filter((p) => p.user_id === userId).map((p) => p.id)
  );
  if (userPlaylistIds.size === 0) return [];

  const seen = new Set();
  return db.playlist_songs
    .filter((ps) => userPlaylistIds.has(ps.playlist_id))
    .sort((a, b) => new Date(b.added_at || 0) - new Date(a.added_at || 0))
    .filter((ps) => {
      const key = `${ps.source_type}:${ps.track_id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((s) => ({
      id: s.id,
      trackId: s.track_id,
      sourceType: s.source_type,
      title: s.title,
      artist: s.artist,
      thumbnailUrl: s.thumbnail_url,
      audioUrl: s.audio_url || '',
      duration: s.duration || '',
      downloadable: s.source_type === 'mp3' && Boolean(s.audio_url),
    }));
}

function cleanSeedText(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .split('|')[0]
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(/\b(official|video|audio|lyrics|lyrical|hd|4k|full song|mv)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildPlaylistSeed(playlistSongs) {
  const genericArtists = new Set(['youtube', 'youtube music', 'unknown artist', 'songer studio']);
  const artistCounts = new Map();

  for (const song of playlistSongs) {
    const artist = String(song.artist || '')
      .replace(/\s*-\s*Topic$/i, '')
      .trim();
    if (!artist || genericArtists.has(artist.toLowerCase())) continue;
    artistCounts.set(artist, (artistCounts.get(artist) || 0) + 1);
  }

  const topArtists = [...artistCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);

  if (topArtists.length > 0) {
    const primaryArtist = topArtists[0];
    return {
      query: `${primaryArtist} latest songs`,
      label: primaryArtist,
    };
  }

  const fallbackTitle = cleanSeedText(playlistSongs[0]?.title);
  if (fallbackTitle) {
    return {
      query: `${fallbackTitle} similar songs`,
      label: fallbackTitle,
    };
  }

  return null;
}

function dedupeTracks(tracks) {
  const seen = new Set();
  const out = [];
  for (const t of tracks) {
    if (!t?.trackId) continue;
    const key = `${t.sourceType}:${t.trackId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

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

async function fetchYouTubeSearchTracks(query, apiKey, options = {}) {
  const {
    maxResults = 12,
    order = 'relevance',
    publishedAfter = '',
  } = options;

  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('type', 'video');
  url.searchParams.set('videoCategoryId', '10');
  url.searchParams.set('videoEmbeddable', 'true');
  url.searchParams.set('regionCode', 'IN');
  url.searchParams.set('maxResults', String(maxResults));
  url.searchParams.set('order', order);
  url.searchParams.set('q', query);
  if (publishedAfter) {
    url.searchParams.set('publishedAfter', publishedAfter);
  }
  url.searchParams.set('key', apiKey);

  const ytResp = await fetch(url);
  if (!ytResp.ok) {
    const detail = await ytResp.text();
    throw new Error(`YouTube search failed (${ytResp.status}): ${detail}`);
  }

  const ytData = await ytResp.json();
  const items = ytData.items || [];
  const videoIds = items.map((i) => i.id?.videoId).filter(Boolean);
  const durations = await fetchYouTubeDurations(videoIds, apiKey);

  return items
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
}

async function fetchTrendingYouTubeTracks(apiKey) {
  const now = Date.now();
  if (trendingCache.tracks.length > 0 && now - trendingCache.timestamp < CACHE_TTL_MS) {
    return trendingCache.tracks;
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
    throw new Error(`YouTube trending failed (${ytResp.status}): ${detail}`);
  }

  const ytData = await ytResp.json();
  const tracks = (ytData.items || []).map((item) => ({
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

  trendingCache = { timestamp: now, tracks };
  return tracks;
}

async function fetchLatestYouTubeTracks(apiKey) {
  const now = Date.now();
  if (latestCache.tracks.length > 0 && now - latestCache.timestamp < CACHE_TTL_MS) {
    return latestCache.tracks;
  }

  const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();
  const tracks = await fetchYouTubeSearchTracks('new song official video', apiKey, {
    maxResults: 12,
    order: 'date',
    publishedAfter: thirtyDaysAgo,
  });

  latestCache = { timestamp: now, tracks };
  return tracks;
}

async function fetchPlaylistRecommendations(userId, playlistSongs, apiKey) {
  if (!playlistSongs.length || !apiKey) {
    return { tracks: [], reason: 'Latest & Trending on YouTube' };
  }

  const seed = buildPlaylistSeed(playlistSongs);
  if (!seed) {
    return { tracks: [], reason: 'Latest & Trending on YouTube' };
  }

  const playlistIds = playlistSongs.map((s) => s.trackId).sort().join(',');
  const cacheKey = `${userId}:${playlistIds}`;
  const cached = playlistRecCache.get(cacheKey);
  const now = Date.now();
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    return { tracks: cached.tracks, reason: cached.reason };
  }

  const playlistIdSet = new Set(playlistSongs.map((s) => s.trackId));
  const rawRecs = await fetchYouTubeSearchTracks(seed.query, apiKey, {
    maxResults: 12,
    order: 'relevance',
  });
  const freshRecs = dedupeTracks(
    rawRecs.filter((t) => !playlistIdSet.has(t.trackId))
  );
  const tracks = freshRecs.length > 0 ? freshRecs : dedupeTracks(rawRecs);
  const reason = `Based on your playlist • ${seed.label}`;

  playlistRecCache.set(cacheKey, { timestamp: now, tracks, reason });
  // Keep cache bounded
  if (playlistRecCache.size > 50) {
    const oldestKey = playlistRecCache.keys().next().value;
    playlistRecCache.delete(oldestKey);
  }

  return { tracks, reason };
}

router.get('/trending', async (req, res) => {
  try {
    const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
    const mp3Tracks = getLocalMp3Songs(req);
    const user = getOptionalUser(req);
    const playlistTracks = user ? getUserPlaylistSongs(user.id) : [];

    if (!apiKey) {
      return res.json({
        apiConfigured: false,
        youtubeTracks: DEMO_YOUTUBE_SONGS,
        latestTracks: DEMO_YOUTUBE_SONGS,
        suggestedTracks: playlistTracks.length > 0 ? playlistTracks : DEMO_YOUTUBE_SONGS,
        suggestionReason:
          playlistTracks.length > 0
            ? 'From your playlists (add YOUTUBE_API_KEY for live YouTube picks)'
            : 'Demo tracks (add YOUTUBE_API_KEY in backend/.env)',
        playlistTracks: playlistTracks.slice(0, 10),
        mp3Tracks,
      });
    }

    let youtubeTracks = [];
    let latestTracks = [];
    let youtubeError;

    try {
      youtubeTracks = await fetchTrendingYouTubeTracks(apiKey);
    } catch (err) {
      console.error('YouTube trending API error:', err.message || err);
      youtubeError = 'YouTube API request failed; showing fallback tracks';
      youtubeTracks = DEMO_YOUTUBE_SONGS;
    }

    try {
      latestTracks = await fetchLatestYouTubeTracks(apiKey);
    } catch (err) {
      console.error('YouTube latest API error:', err.message || err);
      latestTracks = youtubeTracks;
    }

    let suggestedTracks = [];
    let suggestionReason = 'Latest & Trending on YouTube';

    if (playlistTracks.length > 0) {
      try {
        const rec = await fetchPlaylistRecommendations(user.id, playlistTracks, apiKey);
        suggestedTracks = rec.tracks;
        suggestionReason = rec.reason;
      } catch (err) {
        console.error('Playlist recommendation error:', err.message || err);
        suggestedTracks = dedupeTracks([...latestTracks, ...youtubeTracks]).slice(0, 10);
        suggestionReason = 'Latest & Trending on YouTube';
      }
    }

    if (suggestedTracks.length === 0) {
      suggestedTracks = dedupeTracks([...latestTracks, ...youtubeTracks]).slice(0, 10);
      suggestionReason = 'Latest & Trending on YouTube';
    }

    return res.json({
      apiConfigured: true,
      ...(youtubeError ? { youtubeError } : {}),
      youtubeTracks,
      latestTracks,
      suggestedTracks,
      suggestionReason,
      playlistTracks: playlistTracks.slice(0, 10),
      mp3Tracks,
    });
  } catch (err) {
    console.error('Trending songs error:', err);
    return res.status(500).json({ error: 'Failed to load trending songs' });
  }
});

function parseSuggestionPayload(rawText) {
  if (!rawText || typeof rawText !== 'string') return [];
  let text = rawText.trim();
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    // Handle JSONP wrappers like window.google.ac.h([...])
    const start = text.indexOf('(');
    const end = text.lastIndexOf(')');
    if (start !== -1 && end > start) {
      try {
        parsed = JSON.parse(text.slice(start + 1, end));
      } catch {
        return [];
      }
    }
  }
  if (!Array.isArray(parsed) || !Array.isArray(parsed[1])) return [];
  const items = [];
  for (const entry of parsed[1]) {
    if (typeof entry === 'string') {
      items.push(entry);
    } else if (Array.isArray(entry) && typeof entry[0] === 'string') {
      items.push(entry[0]);
    }
  }
  return items;
}

async function fetchYouTubeAutocomplete(query) {
  const endpoints = [
    'https://suggestqueries.google.com/complete/search',
    'https://suggestqueries-clients6.youtube.com/complete/search',
  ];

  for (const base of endpoints) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    try {
      const suggestUrl = new URL(base);
      suggestUrl.searchParams.set('client', 'firefox');
      suggestUrl.searchParams.set('ds', 'yt');
      suggestUrl.searchParams.set('hl', 'en');
      suggestUrl.searchParams.set('gl', 'IN');
      suggestUrl.searchParams.set('ie', 'utf-8');
      suggestUrl.searchParams.set('oe', 'utf-8');
      suggestUrl.searchParams.set('q', query);

      const ytResp = await fetch(suggestUrl.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'application/json, text/plain, */*',
        },
      });
      if (!ytResp.ok) {
        console.error(`YouTube suggestions HTTP ${ytResp.status} from ${base}`);
        continue;
      }
      const rawText = await ytResp.text();
      const items = parseSuggestionPayload(rawText);
      if (items.length > 0) {
        return items;
      }
    } catch (suggestErr) {
      console.error(`YouTube suggestions fetch error (${base}):`, suggestErr.message || suggestErr);
    } finally {
      clearTimeout(timeout);
    }
  }

  return [];
}

router.get('/suggestions', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const qLower = q.toLowerCase();
    const seen = new Set();
    const suggestions = [];

    const addSuggestion = (text) => {
      if (typeof text !== 'string') return;
      const cleaned = text.trim();
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      suggestions.push(cleaned);
    };

    const user = getOptionalUser(req);
    const playlistTracks = user ? getUserPlaylistSongs(user.id) : [];

    // Empty query: suggest from user's playlists + latest/trending YouTube tracks
    if (!q) {
      for (const track of playlistTracks.slice(0, 6)) {
        addSuggestion(cleanSeedText(track.title) || track.title);
      }

      const cachedLatest = latestCache.tracks.length > 0 ? latestCache.tracks : trendingCache.tracks;
      for (const track of cachedLatest.slice(0, 6)) {
        addSuggestion(cleanSeedText(track.title) || track.title);
      }

      if (suggestions.length === 0) {
        const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
        if (apiKey) {
          try {
            const trending = await fetchTrendingYouTubeTracks(apiKey);
            for (const track of trending.slice(0, 6)) {
              addSuggestion(cleanSeedText(track.title) || track.title);
            }
          } catch {
            // Ignore and fall back below
          }
        }
      }

      return res.json({
        suggestions: suggestions.slice(0, 10),
        source: playlistTracks.length > 0 ? 'playlist+latest' : 'latest',
      });
    }

    // Matching songs from the user's playlists appear right away
    for (const track of playlistTracks) {
      if (
        track.title.toLowerCase().includes(qLower) ||
        track.artist.toLowerCase().includes(qLower)
      ) {
        addSuggestion(cleanSeedText(track.title) || track.title);
      }
    }

    // Fetch live YouTube autocomplete suggestions (no API key or quota required)
    const ytItems = await fetchYouTubeAutocomplete(q);
    for (const item of ytItems) {
      addSuggestion(item);
    }

    // Include matching local MP3 titles as suggestions (if user has any)
    const mp3Matches = getLocalMp3Songs(req, q);
    for (const track of mp3Matches) {
      addSuggestion(track.title);
    }

    // Fallback to demo songs if live suggestions are unavailable
    if (suggestions.length === 0) {
      for (const song of DEMO_YOUTUBE_SONGS) {
        if (
          song.title.toLowerCase().includes(qLower) ||
          song.artist.toLowerCase().includes(qLower)
        ) {
          addSuggestion(song.title);
        }
      }
    }

    return res.json({
      suggestions: suggestions.slice(0, 10),
      source: ytItems.length > 0 ? 'youtube' : playlistTracks.length > 0 ? 'playlist' : 'local',
    });
  } catch (err) {
    console.error('Suggestions error:', err);
    return res.json({ suggestions: [], source: 'error' });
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

    const youtubeTracks = await fetchYouTubeSearchTracks(q, apiKey, {
      maxResults: 15,
      order: 'relevance',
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
