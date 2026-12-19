import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { api } from '../services/api';
import { COLORS } from '../theme/colors';
import { Playlist, Track } from '../types/music';
import { showNotice } from '../utils/notify';

interface PlaylistPickerModalProps {
  track: Track | null;
  onClose: () => void;
  onSaved?: () => void;
}

export function PlaylistPickerModal({
  track,
  onClose,
  onSaved,
}: PlaylistPickerModalProps) {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  const loadPlaylists = async () => {
    setLoading(true);
    try {
      const res = await api.getPlaylists();
      setPlaylists(res.playlists);
    } catch (err: any) {
      showNotice('Error', err.message || 'Could not load playlists');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (track) {
      loadPlaylists();
    }
  }, [track]);

  const handleSelect = async (playlist: Playlist) => {
    if (!track) return;
    try {
      await api.addSongToPlaylist(playlist.id, track);
      showNotice('Saved', `Added "${track.title}" to "${playlist.name}"`);
      onSaved?.();
      onClose();
    } catch (err: any) {
      showNotice('Error', err.message || 'Could not add song');
    }
  };

  const handleCreateAndAdd = async () => {
    if (!track || !newName.trim()) return;
    setCreating(true);
    try {
      const res = await api.createPlaylist(newName.trim());
      await api.addSongToPlaylist(res.playlist.id, track);
      setNewName('');
      showNotice('Saved', `Created "${res.playlist.name}" and added song!`);
      onSaved?.();
      onClose();
    } catch (err: any) {
      showNotice('Error', err.message || 'Could not create playlist');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal visible={Boolean(track)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Add to Playlist</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={COLORS.text} />
            </TouchableOpacity>
          </View>

          {track && (
            <Text style={styles.subtitle} numberOfLines={1}>
              {track.title}
            </Text>
          )}

          <View style={styles.createRow}>
            <TextInput
              style={styles.input}
              placeholder="New playlist name..."
              placeholderTextColor={COLORS.textMuted}
              value={newName}
              onChangeText={setNewName}
            />
            <TouchableOpacity
              style={styles.createBtn}
              onPress={handleCreateAndAdd}
              disabled={creating || !newName.trim()}
            >
              {creating ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.createBtnText}>Create</Text>
              )}
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 24 }} />
          ) : (
            <FlatList
              data={playlists}
              keyExtractor={(item) => String(item.id)}
              style={{ maxHeight: 280 }}
              ListEmptyComponent={
                <Text style={styles.empty}>No playlists yet. Create one above!</Text>
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.playlistItem}
                  onPress={() => handleSelect(item)}
                >
                  <Ionicons name="musical-notes" size={20} color={COLORS.primary} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.playlistName}>{item.name}</Text>
                    <Text style={styles.playlistCount}>{item.songCount} songs</Text>
                  </View>
                  <Ionicons name="add" size={22} color={COLORS.textMuted} />
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  createRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  createBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  createBtnText: {
    color: '#062010',
    fontWeight: '700',
  },
  playlistItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  playlistName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  playlistCount: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  empty: {
    color: COLORS.textMuted,
    textAlign: 'center',
    paddingVertical: 20,
  },
});
