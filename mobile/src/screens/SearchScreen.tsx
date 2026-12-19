import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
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
import { Track } from '../types/music';
import { showNotice } from '../utils/notify';

export function SearchScreen() {
  const {
    currentTrack,
    playTrack,
    playNextInQueue,
    addToQueue,
    downloadTrack,
    isDownloaded,
    downloadingIds,
  } = usePlayer();

  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Track[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [pickerTrack, setPickerTrack] = useState<Track | null>(null);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setNotice(null);
    try {
      const res = await api.searchSongs(query.trim());
      setResults(res.tracks || []);
      if (res.message) setNotice(res.message);
    } catch (err: any) {
      showNotice('Search Error', err.message || 'Search failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (track: Track) => {
    try {
      await downloadTrack(track);
      showNotice('Downloaded', `"${track.title}" saved offline!`);
    } catch (err: any) {
      showNotice('Download Info', err.message || 'Unable to download track');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.searchBarRow}>
        <View style={styles.inputWrap}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.input}
            placeholder="Search YouTube songs, artists..."
            placeholderTextColor={COLORS.textMuted}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
        </View>
        <TouchableOpacity style={styles.searchBtn} onPress={handleSearch}>
          <Text style={styles.searchBtnText}>Search</Text>
        </TouchableOpacity>
      </View>

      {notice && <Text style={styles.notice}>{notice}</Text>}

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => `${item.sourceType}-${item.trackId}`}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>
              Type any song or artist name above to search YouTube & MP3 songs.
            </Text>
          }
          renderItem={({ item, index }) => (
            <TrackRow
              track={item}
              isActive={currentTrack?.trackId === item.trackId}
              isDownloaded={isDownloaded(item.trackId)}
              isDownloading={Boolean(downloadingIds[item.trackId])}
              onPlay={() => playTrack(item, results.slice(index + 1))}
              onPlayNext={() => {
                playNextInQueue(item);
                showNotice('Up Next', `"${item.title}" added to play next.`);
              }}
              onAddToQueue={() => {
                addToQueue(item);
                showNotice('Queued', `Added "${item.title}" to Up Next.`);
              }}
              onAddToPlaylist={() => setPickerTrack(item)}
              onDownload={() => handleDownload(item)}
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  searchBarRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  input: {
    flex: 1,
    color: COLORS.text,
    paddingVertical: 11,
    marginLeft: 8,
  },
  searchBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  searchBtnText: {
    color: '#062010',
    fontWeight: '800',
  },
  notice: {
    color: COLORS.warning,
    fontSize: 12,
    marginBottom: 10,
  },
  list: {
    paddingBottom: 110,
  },
  empty: {
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 40,
    fontSize: 14,
  },
});
