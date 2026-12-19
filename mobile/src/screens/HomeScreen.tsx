import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { PlaylistPickerModal } from '../components/PlaylistPickerModal';
import { TrackRow } from '../components/TrackRow';
import { usePlayer } from '../context/PlayerContext';
import { api } from '../services/api';
import { COLORS } from '../theme/colors';
import { Track } from '../types/music';
import { showNotice } from '../utils/notify';

export function HomeScreen() {
  const {
    currentTrack,
    playTrack,
    playNextInQueue,
    addToQueue,
    downloadTrack,
    isDownloaded,
    downloadingIds,
  } = usePlayer();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [apiConfigured, setApiConfigured] = useState(true);
  const [youtubeTracks, setYoutubeTracks] = useState<Track[]>([]);
  const [mp3Tracks, setMp3Tracks] = useState<Track[]>([]);
  const [pickerTrack, setPickerTrack] = useState<Track | null>(null);

  const loadFeed = useCallback(async () => {
    try {
      const res = await api.getTrending();
      setApiConfigured(res.apiConfigured);
      setYoutubeTracks(res.youtubeTracks || []);
      setMp3Tracks(res.mp3Tracks || []);
    } catch (err: any) {
      showNotice('Connection Error', err.message || 'Could not reach backend');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  const handleDownload = async (track: Track) => {
    try {
      await downloadTrack(track);
      showNotice('Downloaded', `"${track.title}" saved in Offline Downloads.`);
    } catch (err: any) {
      showNotice('Download Info', err.message || 'Could not download MP3');
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadFeed();
          }}
          tintColor={COLORS.primary}
        />
      }
    >
      {!apiConfigured && (
        <View style={styles.banner}>
          <Ionicons name="information-circle" size={20} color={COLORS.warning} />
          <Text style={styles.bannerText}>
            Demo mode: Add YOUTUBE_API_KEY in backend/.env to fetch all live YouTube songs.
          </Text>
        </View>
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Offline MP3 Library (Ad-Free)</Text>
        {mp3Tracks.length > 0 && (
          <TouchableOpacity
            onPress={() => playTrack(mp3Tracks[0], mp3Tracks.slice(1))}
          >
            <Text style={styles.playAll}>Play All</Text>
          </TouchableOpacity>
        )}
      </View>

      {mp3Tracks.map((track, idx) => (
        <TrackRow
          key={track.trackId}
          track={track}
          isActive={currentTrack?.trackId === track.trackId}
          isDownloaded={isDownloaded(track.trackId)}
          isDownloading={Boolean(downloadingIds[track.trackId])}
          onPlay={() => playTrack(track, mp3Tracks.slice(idx + 1))}
          onPlayNext={() => {
            playNextInQueue(track);
            showNotice('Up Next', `"${track.title}" will play next.`);
          }}
          onAddToQueue={() => {
            addToQueue(track);
            showNotice('Queued', `Added "${track.title}" to Up Next.`);
          }}
          onAddToPlaylist={() => setPickerTrack(track)}
          onDownload={() => handleDownload(track)}
        />
      ))}

      <View style={[styles.sectionHeader, { marginTop: 18 }]}>
        <Text style={styles.sectionTitle}>YouTube Music</Text>
        {youtubeTracks.length > 0 && (
          <TouchableOpacity
            onPress={() => playTrack(youtubeTracks[0], youtubeTracks.slice(1))}
          >
            <Text style={styles.playAll}>Play All</Text>
          </TouchableOpacity>
        )}
      </View>

      {youtubeTracks.map((track, idx) => (
        <TrackRow
          key={track.trackId}
          track={track}
          isActive={currentTrack?.trackId === track.trackId}
          onPlay={() => playTrack(track, youtubeTracks.slice(idx + 1))}
          onPlayNext={() => {
            playNextInQueue(track);
            showNotice('Up Next', `"${track.title}" will play next.`);
          }}
          onAddToQueue={() => {
            addToQueue(track);
            showNotice('Queued', `Added "${track.title}" to Up Next.`);
          }}
          onAddToPlaylist={() => setPickerTrack(track)}
          onDownload={() => handleDownload(track)}
        />
      ))}

      <PlaylistPickerModal
        track={pickerTrack}
        onClose={() => setPickerTrack(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: 16,
    paddingBottom: 110,
  },
  center: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderColor: COLORS.warning,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  bannerText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700',
  },
  playAll: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
  },
});
