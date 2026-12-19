import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { PlaylistPickerModal } from '../components/PlaylistPickerModal';
import { TrackRow } from '../components/TrackRow';
import { usePlayer } from '../context/PlayerContext';
import { api } from '../services/api';
import { COLORS } from '../theme/colors';
import { Playlist, Track } from '../types/music';
import { showNotice } from '../utils/notify';

export function PlaylistsScreen() {
  const {
    currentTrack,
    playTrack,
    playNextInQueue,
    addToQueue,
    downloadTrack,
    isDownloaded,
    downloadingIds,
  } = usePlayer();

  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selected, setSelected] = useState<Playlist | null>(null);
  const [songs, setSongs] = useState<Track[]>([]);
  const [newName, setNewName] = useState('');
  const [loading, setLoading] = useState(true);
  const [pickerTrack, setPickerTrack] = useState<Track | null>(null);

  const loadPlaylists = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getPlaylists();
      setPlaylists(res.playlists);
    } catch (err: any) {
      showNotice('Error', err.message || 'Failed to load playlists');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlaylists();
  }, [loadPlaylists]);

  const openPlaylist = async (playlist: Playlist) => {
    setLoading(true);
    try {
      const res = await api.getPlaylistSongs(playlist.id);
      setSelected(res.playlist);
      setSongs(res.songs);
    } catch (err: any) {
      showNotice('Error', err.message || 'Failed to load playlist songs');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!newName.trim()) return;
    try {
      await api.createPlaylist(newName.trim());
      setNewName('');
      loadPlaylists();
    } catch (err: any) {
      showNotice('Error', err.message || 'Failed to create playlist');
    }
  };

  const handleDeletePlaylist = async (playlist: Playlist) => {
    try {
      await api.deletePlaylist(playlist.id);
      loadPlaylists();
    } catch (err: any) {
      showNotice('Error', err.message || 'Failed to delete playlist');
    }
  };

  const handleRemoveSong = async (songRowId?: number) => {
    if (!selected || !songRowId) return;
    try {
      await api.removeSongFromPlaylist(selected.id, songRowId);
      setSongs((prev) => prev.filter((s) => s.id !== songRowId));
    } catch (err: any) {
      showNotice('Error', err.message || 'Failed to remove song');
    }
  };

  if (selected) {
    return (
      <View style={styles.container}>
        <View style={styles.detailHeader}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              setSelected(null);
              loadPlaylists();
            }}
          >
            <Ionicons name="arrow-back" size={22} color={COLORS.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.detailTitle}>{selected.name}</Text>
            <Text style={styles.detailSub}>{songs.length} songs</Text>
          </View>
          {songs.length > 0 && (
            <TouchableOpacity
              style={styles.playAllBtn}
              onPress={() => playTrack(songs[0], songs.slice(1))}
            >
              <Ionicons name="play" size={16} color="#062010" />
              <Text style={styles.playAllBtnText}>Play All</Text>
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />
        ) : (
          <FlatList
            data={songs}
            keyExtractor={(item, idx) => `${item.id || item.trackId}-${idx}`}
            contentContainerStyle={{ paddingBottom: 110 }}
            ListEmptyComponent={
              <Text style={styles.empty}>
                This playlist is empty. Add songs from Home or Search!
              </Text>
            }
            renderItem={({ item, index }) => (
              <TrackRow
                track={item}
                isActive={currentTrack?.trackId === item.trackId}
                isDownloaded={isDownloaded(item.trackId)}
                isDownloading={Boolean(downloadingIds[item.trackId])}
                onPlay={() => playTrack(item, songs.slice(index + 1))}
                onPlayNext={() => playNextInQueue(item)}
                onAddToQueue={() => addToQueue(item)}
                onAddToPlaylist={() => setPickerTrack(item)}
                onDownload={() =>
                  downloadTrack(item).catch((e) =>
                    showNotice('Download Info', e.message)
                  )
                }
                onRemove={() => handleRemoveSong(item.id)}
              />
            )}
          />
        )}

        <PlaylistPickerModal
          track={pickerTrack}
          onClose={() => setPickerTrack(null)}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.createRow}>
        <TextInput
          style={styles.input}
          placeholder="Create new playlist..."
          placeholderTextColor={COLORS.textMuted}
          value={newName}
          onChangeText={setNewName}
        />
        <TouchableOpacity style={styles.createBtn} onPress={handleCreate}>
          <Ionicons name="add" size={22} color="#062010" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={playlists}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ paddingBottom: 110 }}
          ListEmptyComponent={
            <Text style={styles.empty}>No playlists yet. Create your first playlist above!</Text>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.playlistCard}
              onPress={() => openPlaylist(item)}
            >
              <View style={styles.playlistIcon}>
                <Ionicons name="musical-notes" size={22} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.playlistName}>{item.name}</Text>
                <Text style={styles.playlistCount}>{item.songCount} songs</Text>
              </View>
              <TouchableOpacity
                style={{ padding: 8 }}
                onPress={() => handleDeletePlaylist(item)}
              >
                <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
              </TouchableOpacity>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  createRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  createBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playlistCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  playlistIcon: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playlistName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  playlistCount: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 10,
  },
  backBtn: {
    padding: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
  },
  detailTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  detailSub: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  playAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  playAllBtnText: {
    color: '#062010',
    fontWeight: '800',
    fontSize: 13,
  },
  empty: {
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 40,
  },
});
