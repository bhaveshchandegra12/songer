import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  ScrollView,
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

const RECENT_SEARCHES_KEY = 'songer_recent_searches';
const MAX_RECENT_SEARCHES = 8;

function renderHighlightedSuggestion(text: string, query: string) {
  const q = query.trim();
  if (!q) {
    return <Text style={styles.suggestionText} numberOfLines={1}>{text}</Text>;
  }
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) {
    return <Text style={styles.suggestionText} numberOfLines={1}>{text}</Text>;
  }
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + q.length);
  const after = text.slice(idx + q.length);
  return (
    <Text style={styles.suggestionText} numberOfLines={1}>
      {before}
      <Text style={styles.suggestionMatch}>{match}</Text>
      {after}
    </Text>
  );
}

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
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggestedDefaults, setSuggestedDefaults] = useState<string[]>([]);
  const [suggestedDefaultsLabel, setSuggestedDefaultsLabel] = useState('Suggested');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const inputRef = useRef<TextInput>(null);
  const suggestRequestIdRef = useRef(0);

  useEffect(() => {
    AsyncStorage.getItem(RECENT_SEARCHES_KEY)
      .then((raw) => {
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setRecentSearches(parsed.filter((s) => typeof s === 'string'));
          }
        } catch {
          // Ignore malformed storage
        }
      })
      .catch(() => {});

    api
      .getSearchSuggestions('')
      .then((res) => {
        if (Array.isArray(res.suggestions)) {
          setSuggestedDefaults(res.suggestions);
        }
        if (res.source === 'playlist+latest') {
          setSuggestedDefaultsLabel('From your playlists & latest');
        } else {
          setSuggestedDefaultsLabel('Latest & trending suggestions');
        }
      })
      .catch(() => {});
  }, []);

  const saveRecentSearch = (term: string) => {
    const cleaned = term.trim();
    if (!cleaned) return;
    setRecentSearches((prev) => {
      const updated = [
        cleaned,
        ...prev.filter((item) => item.toLowerCase() !== cleaned.toLowerCase()),
      ].slice(0, MAX_RECENT_SEARCHES);
      AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  };

  const removeRecentSearch = (term: string) => {
    setRecentSearches((prev) => {
      const updated = prev.filter((item) => item !== term);
      AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  };

  useEffect(() => {
    const trimmed = query.trim();

    if (!trimmed) {
      suggestRequestIdRef.current += 1;
      setSuggestions([]);
      setSuggestError(null);
      setLoadingSuggestions(false);
      return;
    }

    if (!isInputFocused && !showSuggestions) {
      return;
    }

    const requestId = ++suggestRequestIdRef.current;
    setLoadingSuggestions(true);
    setSuggestError(null);

    const timer = setTimeout(async () => {
      try {
        const res = await api.getSearchSuggestions(trimmed);
        if (suggestRequestIdRef.current === requestId) {
          setSuggestions(Array.isArray(res.suggestions) ? res.suggestions : []);
          setSuggestError(null);
        }
      } catch (err: any) {
        if (suggestRequestIdRef.current === requestId) {
          const msg = String(err?.message || 'Could not load suggestions');
          const recentMatches = recentSearches.filter((item) =>
            item.toLowerCase().includes(trimmed.toLowerCase())
          );
          setSuggestions(recentMatches);
          if (msg.includes('404')) {
            setSuggestError('Restart backend server (npm run dev) to enable live YouTube suggestions.');
          } else {
            setSuggestError(msg);
          }
        }
      } finally {
        if (suggestRequestIdRef.current === requestId) {
          setLoadingSuggestions(false);
        }
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query, isInputFocused, showSuggestions, recentSearches]);

  const handleSearch = async (overrideQuery?: string) => {
    const term = (overrideQuery ?? query).trim();
    if (!term) return;

    suggestRequestIdRef.current += 1;
    setQuery(term);
    setShowSuggestions(false);
    setIsInputFocused(false);
    setLoadingSuggestions(false);
    setSuggestError(null);
    Keyboard.dismiss();
    inputRef.current?.blur();

    saveRecentSearch(term);
    setLoading(true);
    setNotice(null);
    try {
      const res = await api.searchSongs(term);
      setResults(res.tracks || []);
      if (res.message) setNotice(res.message);
    } catch (err: any) {
      showNotice('Search Error', err.message || 'Search failed');
    } finally {
      setLoading(false);
    }
  };

  const handleFillSuggestion = (text: string) => {
    setQuery(text);
    setShowSuggestions(true);
    setIsInputFocused(true);
    inputRef.current?.focus();
  };

  const handleClearQuery = () => {
    suggestRequestIdRef.current += 1;
    setQuery('');
    setSuggestions([]);
    setSuggestError(null);
    setLoadingSuggestions(false);
    setShowSuggestions(true);
    setIsInputFocused(true);
    inputRef.current?.focus();
  };

  const handleDownload = async (track: Track) => {
    try {
      await downloadTrack(track);
      showNotice('Downloaded', `"${track.title}" saved offline!`);
    } catch (err: any) {
      showNotice('Download Info', err.message || 'Unable to download track');
    }
  };

  const trimmedQuery = query.trim();
  const isShowingRecent = showSuggestions && !trimmedQuery && recentSearches.length > 0;
  const filteredDefaults = suggestedDefaults.filter(
    (s) => !recentSearches.some((r) => r.toLowerCase() === s.toLowerCase())
  );
  const isShowingDefaults = showSuggestions && !trimmedQuery && filteredDefaults.length > 0;
  const isShowingLive = showSuggestions && Boolean(trimmedQuery);
  const dropdownVisible = isShowingRecent || isShowingDefaults || isShowingLive;

  return (
    <View style={styles.container}>
      <View style={styles.searchBarRow}>
        <View style={styles.inputWrap}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            ref={inputRef}
            style={styles.input}
            placeholder="Search YouTube songs, artists..."
            placeholderTextColor={COLORS.textMuted}
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              setShowSuggestions(true);
            }}
            onFocus={() => {
              setIsInputFocused(true);
              setShowSuggestions(true);
            }}
            onSubmitEditing={() => handleSearch()}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity
              onPress={handleClearQuery}
              style={styles.clearBtn}
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity style={styles.searchBtn} onPress={() => handleSearch()}>
          <Text style={styles.searchBtnText}>Search</Text>
        </TouchableOpacity>
      </View>

      {dropdownVisible && (
        <View style={styles.suggestionsBox}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={styles.suggestionsScroll}
          >
            {isShowingRecent && (
              <>
                <Text style={styles.suggestionsHeader}>Recent searches</Text>
                {recentSearches.map((item) => (
                  <View key={`recent-${item}`} style={styles.suggestionRow}>
                    <TouchableOpacity
                      style={styles.suggestionMain}
                      onPress={() => handleSearch(item)}
                    >
                      <Ionicons
                        name="time-outline"
                        size={18}
                        color={COLORS.textMuted}
                        style={styles.suggestionIcon}
                      />
                      <Text style={styles.suggestionText} numberOfLines={1}>
                        {item}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.suggestionAction}
                      onPress={() => handleFillSuggestion(item)}
                      accessibilityLabel="Use search query"
                    >
                      <Ionicons
                        name="arrow-up-outline"
                        size={18}
                        color={COLORS.textMuted}
                        style={styles.fillArrow}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.suggestionAction}
                      onPress={() => removeRecentSearch(item)}
                      accessibilityLabel="Remove recent search"
                    >
                      <Ionicons name="close" size={17} color={COLORS.textMuted} />
                    </TouchableOpacity>
                  </View>
                ))}
              </>
            )}

            {isShowingDefaults && (
              <>
                <Text style={styles.suggestionsHeader}>{suggestedDefaultsLabel}</Text>
                {filteredDefaults.map((item) => (
                  <View key={`default-${item}`} style={styles.suggestionRow}>
                    <TouchableOpacity
                      style={styles.suggestionMain}
                      onPress={() => handleSearch(item)}
                    >
                      <Ionicons
                        name="sparkles-outline"
                        size={17}
                        color={COLORS.primary}
                        style={styles.suggestionIcon}
                      />
                      <Text style={styles.suggestionText} numberOfLines={1}>
                        {item}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.suggestionAction}
                      onPress={() => handleFillSuggestion(item)}
                      accessibilityLabel="Fill search box"
                    >
                      <Ionicons
                        name="arrow-up-outline"
                        size={18}
                        color={COLORS.textMuted}
                        style={styles.fillArrow}
                      />
                    </TouchableOpacity>
                  </View>
                ))}
              </>
            )}

            {isShowingLive && (
              <>
                {suggestError && (
                  <View style={styles.suggestionsErrorRow}>
                    <Ionicons name="alert-circle-outline" size={16} color={COLORS.warning} />
                    <Text style={styles.suggestionsErrorText}>{suggestError}</Text>
                  </View>
                )}
                {loadingSuggestions && suggestions.length === 0 && (
                  <View style={styles.suggestionsLoading}>
                    <ActivityIndicator size="small" color={COLORS.primary} />
                    <Text style={styles.suggestionsLoadingText}>Searching suggestions...</Text>
                  </View>
                )}
                {!loadingSuggestions && !suggestError && suggestions.length === 0 && (
                  <View style={styles.suggestionsLoading}>
                    <Text style={styles.suggestionsLoadingText}>
                      No suggestions found for "{trimmedQuery}"
                    </Text>
                  </View>
                )}
                {suggestions.map((item) => (
                  <View key={`yt-${item}`} style={styles.suggestionRow}>
                    <TouchableOpacity
                      style={styles.suggestionMain}
                      onPress={() => handleSearch(item)}
                    >
                      <Ionicons
                        name="search-outline"
                        size={18}
                        color={COLORS.textMuted}
                        style={styles.suggestionIcon}
                      />
                      {renderHighlightedSuggestion(item, trimmedQuery)}
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.suggestionAction}
                      onPress={() => handleFillSuggestion(item)}
                      accessibilityLabel="Fill search box"
                    >
                      <Ionicons
                        name="arrow-up-outline"
                        size={18}
                        color={COLORS.textMuted}
                        style={styles.fillArrow}
                      />
                    </TouchableOpacity>
                  </View>
                ))}
              </>
            )}
          </ScrollView>
        </View>
      )}

      {notice && <Text style={styles.notice}>{notice}</Text>}

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => `${item.sourceType}-${item.trackId}`}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          onScrollBeginDrag={() => {
            if (showSuggestions) {
              setShowSuggestions(false);
              Keyboard.dismiss();
            }
          }}
          ListEmptyComponent={
            !dropdownVisible ? (
              <Text style={styles.empty}>
                Type any song or artist name above to search YouTube & MP3 songs.
              </Text>
            ) : null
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
    marginBottom: 8,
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
  clearBtn: {
    padding: 4,
    marginLeft: 4,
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
  suggestionsBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
    overflow: 'hidden',
    flexShrink: 0,
  },
  suggestionsErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  suggestionsErrorText: {
    flex: 1,
    color: COLORS.warning,
    fontSize: 12,
  },
  suggestionsScroll: {
    maxHeight: 320,
  },
  suggestionsHeader: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  suggestionMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingLeft: 14,
    paddingRight: 8,
  },
  suggestionIcon: {
    marginRight: 12,
  },
  suggestionText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
  },
  suggestionMatch: {
    fontWeight: '800',
    color: COLORS.primary,
  },
  suggestionAction: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fillArrow: {
    transform: [{ rotate: '-45deg' }],
  },
  suggestionsLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  suggestionsLoadingText: {
    color: COLORS.textMuted,
    fontSize: 13,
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
