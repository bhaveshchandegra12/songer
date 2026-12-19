const express = require('express');
const { nextId, readDb, updateDb } = require('../config/db');
const { authRequired } = require('../middleware/auth');

const router = express.Router();

router.use(authRequired);

router.get('/', (req, res) => {
  try {
    const db = readDb();
    const playlists = db.playlists
      .filter((p) => p.user_id === req.user.id)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        created_at: p.created_at,
        songCount: db.playlist_songs.filter((ps) => ps.playlist_id === p.id).length,
      }));

    return res.json({ playlists });
  } catch (err) {
    console.error('List playlists error:', err);
    return res.status(500).json({ error: 'Failed to load playlists' });
  }
});

router.post('/', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    if (!name) {
      return res.status(400).json({ error: 'Playlist name is required' });
    }

    const playlist = await updateDb((db) => {
      const created = {
        id: nextId(db, 'playlists'),
        user_id: req.user.id,
        name,
        description,
        created_at: new Date().toISOString(),
      };
      db.playlists.push(created);
      return {
        id: created.id,
        name: created.name,
        description: created.description,
        songCount: 0,
      };
    });

    return res.status(201).json({ playlist });
  } catch (err) {
    console.error('Create playlist error:', err);
    return res.status(500).json({ error: 'Failed to create playlist' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const playlistId = Number(req.params.id);
    const deleted = await updateDb((db) => {
      const idx = db.playlists.findIndex(
        (p) => p.id === playlistId && p.user_id === req.user.id
      );
      if (idx === -1) return false;
      db.playlists.splice(idx, 1);
      db.playlist_songs = db.playlist_songs.filter(
        (ps) => ps.playlist_id !== playlistId
      );
      return true;
    });

    if (!deleted) {
      return res.status(404).json({ error: 'Playlist not found' });
    }
    return res.json({ deleted: true });
  } catch (err) {
    console.error('Delete playlist error:', err);
    return res.status(500).json({ error: 'Failed to delete playlist' });
  }
});

router.get('/:id/songs', (req, res) => {
  try {
    const playlistId = Number(req.params.id);
    const db = readDb();
    const playlist = db.playlists.find(
      (p) => p.id === playlistId && p.user_id === req.user.id
    );
    if (!playlist) {
      return res.status(404).json({ error: 'Playlist not found' });
    }

    const songs = db.playlist_songs
      .filter((ps) => ps.playlist_id === playlistId)
      .sort((a, b) => a.position - b.position || a.id - b.id)
      .map((s) => ({
        id: s.id,
        trackId: s.track_id,
        sourceType: s.source_type,
        title: s.title,
        artist: s.artist,
        thumbnailUrl: s.thumbnail_url,
        audioUrl: s.audio_url,
        duration: s.duration,
        position: s.position,
        downloadable: s.source_type === 'mp3',
      }));

    return res.json({
      playlist: {
        id: playlist.id,
        name: playlist.name,
        description: playlist.description,
      },
      songs,
    });
  } catch (err) {
    console.error('Get playlist songs error:', err);
    return res.status(500).json({ error: 'Failed to load playlist songs' });
  }
});

router.post('/:id/songs', async (req, res) => {
  try {
    const playlistId = Number(req.params.id);
    const trackId = String(req.body.trackId || '').trim();
    const sourceType = req.body.sourceType === 'mp3' ? 'mp3' : 'youtube';
    const title = String(req.body.title || '').trim();
    const artist = String(req.body.artist || 'Unknown Artist').trim();
    const thumbnailUrl = String(req.body.thumbnailUrl || '').trim();
    const audioUrl = String(req.body.audioUrl || '').trim();
    const duration = String(req.body.duration || '').trim();

    if (!trackId || !title) {
      return res.status(400).json({ error: 'trackId and title are required' });
    }

    const outcome = await updateDb((db) => {
      const playlist = db.playlists.find(
        (p) => p.id === playlistId && p.user_id === req.user.id
      );
      if (!playlist) return { notFound: true };

      const existing = db.playlist_songs.find(
        (ps) =>
          ps.playlist_id === playlistId &&
          ps.track_id === trackId &&
          ps.source_type === sourceType
      );
      if (existing) {
        existing.title = title;
        existing.artist = artist;
        existing.thumbnail_url = thumbnailUrl;
        existing.audio_url = audioUrl;
        existing.duration = duration;
        return { added: true };
      }

      const maxPos = db.playlist_songs
        .filter((ps) => ps.playlist_id === playlistId)
        .reduce((max, ps) => Math.max(max, ps.position), -1);

      db.playlist_songs.push({
        id: nextId(db, 'playlist_songs'),
        playlist_id: playlistId,
        track_id: trackId,
        source_type: sourceType,
        title,
        artist,
        thumbnail_url: thumbnailUrl,
        audio_url: audioUrl,
        duration,
        position: maxPos + 1,
        added_at: new Date().toISOString(),
      });

      return { added: true };
    });

    if (outcome.notFound) {
      return res.status(404).json({ error: 'Playlist not found' });
    }

    return res.status(201).json({ added: true });
  } catch (err) {
    console.error('Add playlist song error:', err);
    return res.status(500).json({ error: 'Failed to add song to playlist' });
  }
});

router.delete('/:id/songs/:songId', async (req, res) => {
  try {
    const playlistId = Number(req.params.id);
    const songId = Number(req.params.songId);

    const outcome = await updateDb((db) => {
      const playlist = db.playlists.find(
        (p) => p.id === playlistId && p.user_id === req.user.id
      );
      if (!playlist) return { error: 'Playlist not found' };

      const idx = db.playlist_songs.findIndex(
        (ps) => ps.id === songId && ps.playlist_id === playlistId
      );
      if (idx === -1) return { error: 'Song not found in playlist' };

      db.playlist_songs.splice(idx, 1);
      return { deleted: true };
    });

    if (outcome.error) {
      return res.status(404).json({ error: outcome.error });
    }

    return res.json({ deleted: true });
  } catch (err) {
    console.error('Remove playlist song error:', err);
    return res.status(500).json({ error: 'Failed to remove song from playlist' });
  }
});

module.exports = router;
