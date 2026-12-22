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
  const [latestTracks, setLatestTracks] = useState<Track[]>([]);
  const [suggestedTracks, setSuggestedTracks] = useState<Track[]>([]);
  const [suggestionReason, setSuggestionReason] = useState('');
  const [playlistTracks, setPlaylistTracks] = useState<Track[]>([]);
  const [mp3Tracks, setMp3Tracks] = useState<Track[]>([]);
  const [pickerTrack, setPickerTrack] = useState<Track | null>(null);

  const loadFeed = useCallback(async () => {
    try {
      const res = await api.getTrending();
      setApiConfigured(res.apiConfigured);
      setYoutubeTracks(res.youtubeTracks || []);
      setLatestTracks(res.latestTracks || []);
      setSuggestedTracks(res.suggestedTracks || []);
      setSuggestionReason(res.suggestionReason || '');
      setPlaylistTracks(res.playlistTracks || []);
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

      {suggestedTracks.length > 0 && (
        <>
          <View style={styles.sectionHeader}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={styles.sectionTitle}>Suggested For You</Text>
              {Boolean(suggestionReason) && (
                <Text style={styles.sectionSub} numberOfLines={1}>
                  {suggestionReason}
                </Text>
              )}
            </View>
            <TouchableOpacity
              onPress={() => playTrack(suggestedTracks[0], suggestedTracks.slice(1))}
            >
              <Text style={styles.playAll}>Play All</Text>
            </TouchableOpacity>
          </View>

          {suggestedTracks.map((track, idx) => (
            <TrackRow
              key={`sug-${track.sourceType}-${track.trackId}`}
              track={track}
              isActive={currentTrack?.trackId === track.trackId}
              isDownloaded={isDownloaded(track.trackId)}
              isDownloading={Boolean(downloadingIds[track.trackId])}
              onPlay={() => playTrack(track, suggestedTracks.slice(idx + 1))}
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
        </>
      )}

      {latestTracks.length > 0 && (
        <>
          <View style={[styles.sectionHeader, suggestedTracks.length > 0 && { marginTop: 18 }]}>
            <Text style={styles.sectionTitle}>Latest on YouTube</Text>
            <TouchableOpacity
              onPress={() => playTrack(latestTracks[0], latestTracks.slice(1))}
            >
              <Text style={styles.playAll}>Play All</Text>
            </TouchableOpacity>
          </View>

          {latestTracks.map((track, idx) => (
            <TrackRow
              key={`latest-${track.trackId}`}
              track={track}
              isActive={currentTrack?.trackId === track.trackId}
              onPlay={() => playTrack(track, latestTracks.slice(idx + 1))}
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
        </>
      )}

      <View
        style={[
          styles.sectionHeader,
          (suggestedTracks.length > 0 || latestTracks.length > 0) && { marginTop: 18 },
        ]}
      >
        <Text style={styles.sectionTitle}>Trending YouTube Music</Text>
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
          key={`yt-${track.trackId}`}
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

      {playlistTracks.length > 0 && (
        <>
          <View style={[styles.sectionHeader, { marginTop: 18 }]}>
            <Text style={styles.sectionTitle}>From Your Playlists</Text>
            <TouchableOpacity
              onPress={() => playTrack(playlistTracks[0], playlistTracks.slice(1))}
            >
              <Text style={styles.playAll}>Play All</Text>
            </TouchableOpacity>
          </View>

          {playlistTracks.map((track, idx) => (
            <TrackRow
              key={`pl-${track.sourceType}-${track.trackId}`}
              track={track}
              isActive={currentTrack?.trackId === track.trackId}
              isDownloaded={isDownloaded(track.trackId)}
              isDownloading={Boolean(downloadingIds[track.trackId])}
              onPlay={() => playTrack(track, playlistTracks.slice(idx + 1))}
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
        </>
      )}

      {mp3Tracks.length > 0 && (
        <>
          <View style={[styles.sectionHeader, { marginTop: 18 }]}>
            <Text style={styles.sectionTitle}>Offline MP3 Library (Ad-Free)</Text>
            <TouchableOpacity
              onPress={() => playTrack(mp3Tracks[0], mp3Tracks.slice(1))}
            >
              <Text style={styles.playAll}>Play All</Text>
            </TouchableOpacity>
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
        </>
      )}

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
  sectionSub: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  playAll: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
  },
});
