import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { PlaylistPickerModal } from '../components/PlaylistPickerModal';
import { TrackRow } from '../components/TrackRow';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { COLORS } from '../theme/colors';
import { Track } from '../types/music';

export function DownloadsScreen() {
  const { user, logout } = useAuth();
  const {
    downloads,
    currentTrack,
    playTrack,
    playNextInQueue,
    addToQueue,
    deleteDownload,
  } = usePlayer();

  const [pickerTrack, setPickerTrack] = useState<Track | null>(null);

  return (
    <View style={styles.container}>
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={24} color="#062010" />
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.userName}>{user?.name}</Text>
          <Text style={styles.userMeta}>{user?.mobile}</Text>
          <Text style={styles.userMeta}>{user?.email}</Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
          <Ionicons name="log-out-outline" size={18} color={COLORS.danger} />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Offline MP3 Downloads ({downloads.length})</Text>
        {downloads.length > 0 && (
          <TouchableOpacity
            onPress={() => playTrack(downloads[0], downloads.slice(1))}
          >
            <Text style={styles.playAll}>Play All</Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={downloads}
        keyExtractor={(item) => item.trackId}
        contentContainerStyle={{ paddingBottom: 110 }}
        ListEmptyComponent={
          <Text style={styles.empty}>
            No offline MP3s yet. Download MP3 tracks from the Home tab to listen offline!
          </Text>
        }
        renderItem={({ item, index }) => (
          <TrackRow
            track={item}
            isActive={currentTrack?.trackId === item.trackId}
            isDownloaded
            onPlay={() => playTrack(item, downloads.slice(index + 1))}
            onPlayNext={() => playNextInQueue(item)}
            onAddToQueue={() => addToQueue(item)}
            onAddToPlaylist={() => setPickerTrack(item)}
            onRemove={() => deleteDownload(item.trackId)}
          />
        )}
      />

      <PlaylistPickerModal
        track={pickerTrack}
        onClose={() => setPickerTrack(null)}
      />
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
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  userMeta: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 1,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderColor: 'rgba(239, 68, 68, 0.45)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  logoutText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '700',
  },
  playAll: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  empty: {
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 32,
  },
});
