import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import {
  BackHandler,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePlayer } from '../context/PlayerContext';
import { COLORS } from '../theme/colors';
import { showNotice } from '../utils/notify';
import { YouTubeEmbed } from './YouTubeEmbed';

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function PlayerOverlay() {
  const insets = useSafeAreaInsets();
  const {
    currentTrack,
    queue,
    history,
    isPlaying,
    progressSeconds,
    durationSeconds,
    isFullPlayerOpen,
    setFullPlayerOpen,
    togglePlayPause,
    playNext,
    playPrevious,
    playTrack,
    removeFromQueue,
    moveQueueItem,
    clearQueue,
    seekMp3To,
    onYouTubeStateChange,
    downloadTrack,
    isDownloaded,
  } = usePlayer();

  useEffect(() => {
    if (!isFullPlayerOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setFullPlayerOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [isFullPlayerOpen, setFullPlayerOpen]);

  if (!currentTrack) {
    return null;
  }

  const isYouTube = currentTrack.sourceType === 'youtube';
  const progressRatio =
    durationSeconds > 0 ? Math.min(1, progressSeconds / durationSeconds) : 0;

  const handleDownloadPress = async () => {
    try {
      await downloadTrack(currentTrack);
      showNotice('Downloaded', `"${currentTrack.title}" saved!`);
    } catch (err: any) {
      showNotice('Download Info', err.message || 'Unable to download track');
    }
  };

  return (
    <>
      {/* Persistent Mini Player */}
      <TouchableOpacity
        style={styles.miniPlayer}
        onPress={() => setFullPlayerOpen(true)}
        activeOpacity={0.9}
      >
        <Image
          source={{
            uri: currentTrack.thumbnailUrl || 'https://picsum.photos/seed/songer/200/200',
          }}
          style={styles.miniThumb}
        />
        <View style={styles.miniInfo}>
          <Text style={styles.miniTitle} numberOfLines={1}>
            {currentTrack.title}
          </Text>
          <Text style={styles.miniArtist} numberOfLines={1}>
            {currentTrack.artist} • {queue.length} in Up Next
          </Text>
        </View>
        <TouchableOpacity
          style={styles.miniBtn}
          onPress={(e) => {
            e.stopPropagation();
            togglePlayPause();
          }}
        >
          <Ionicons
            name={isPlaying ? 'pause' : 'play'}
            size={22}
            color={COLORS.text}
          />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.miniBtn}
          onPress={(e) => {
            e.stopPropagation();
            playNext();
          }}
        >
          <Ionicons name="play-skip-forward" size={22} color={COLORS.text} />
        </TouchableOpacity>
      </TouchableOpacity>

      {/* Full Player + Up Next Queue Overlay (kept mounted so playback never restarts) */}
      <View
        style={[
          styles.fullContainer,
          {
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: Math.max(insets.bottom, 20),
          },
          !isFullPlayerOpen && styles.fullContainerHidden,
        ]}
        pointerEvents={isFullPlayerOpen ? 'auto' : 'none'}
        accessibilityElementsHidden={!isFullPlayerOpen}
        importantForAccessibility={isFullPlayerOpen ? 'yes' : 'no-hide-descendants'}
      >
          <View style={styles.fullHeader}>
            <TouchableOpacity onPress={() => setFullPlayerOpen(false)}>
              <Ionicons name="chevron-down" size={28} color={COLORS.text} />
            </TouchableOpacity>
            <Text style={styles.fullHeaderLabel}>
              {isYouTube ? 'YOUTUBE PLAYER' : 'MP3 PLAYER'}
            </Text>
            {!isYouTube ? (
              <TouchableOpacity onPress={handleDownloadPress}>
                <Ionicons
                  name={isDownloaded(currentTrack.trackId) ? 'checkmark-circle' : 'download-outline'}
                  size={24}
                  color={isDownloaded(currentTrack.trackId) ? COLORS.primary : COLORS.text}
                />
              </TouchableOpacity>
            ) : (
              <View style={{ width: 24 }} />
            )}
          </View>

          <View style={styles.mediaBox}>
            {isYouTube ? (
              <YouTubeEmbed
                height={210}
                playing={isPlaying}
                videoId={currentTrack.trackId}
                onChangeState={onYouTubeStateChange}
              />
            ) : (
              <Image
                source={{
                  uri: currentTrack.thumbnailUrl || 'https://picsum.photos/seed/songer/400/400',
                }}
                style={styles.fullArtwork}
              />
            )}
          </View>

          <View style={styles.trackDetails}>
            <Text style={styles.fullTitle} numberOfLines={2}>
              {currentTrack.title}
            </Text>
            <Text style={styles.fullArtist} numberOfLines={1}>
              {currentTrack.artist}
            </Text>
          </View>

          {!isYouTube && (
            <View style={styles.progressSection}>
              <TouchableOpacity
                style={styles.progressTrack}
                activeOpacity={0.9}
                onPress={() => {
                  if (durationSeconds > 0) {
                    const nextSec = (progressSeconds + 2) % durationSeconds;
                    seekMp3To(nextSec);
                  }
                }}
              >
                <View style={[styles.progressFill, { width: `${progressRatio * 100}%` }]} />
              </TouchableOpacity>
              <View style={styles.timeRow}>
                <Text style={styles.timeText}>{formatTime(progressSeconds)}</Text>
                <Text style={styles.timeText}>{formatTime(durationSeconds)}</Text>
              </View>
            </View>
          )}

          <View style={styles.controlsRow}>
            <TouchableOpacity
              onPress={playPrevious}
              disabled={history.length === 0}
              style={[styles.ctrlBtn, history.length === 0 && { opacity: 0.35 }]}
            >
              <Ionicons name="play-skip-back" size={30} color={COLORS.text} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.playMainBtn} onPress={togglePlayPause}>
              <Ionicons
                name={isPlaying ? 'pause' : 'play'}
                size={32}
                color="#062010"
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={playNext}
              disabled={queue.length === 0}
              style={[styles.ctrlBtn, queue.length === 0 && { opacity: 0.35 }]}
            >
              <Ionicons name="play-skip-forward" size={30} color={COLORS.text} />
            </TouchableOpacity>
          </View>

          {/* List Next Song / Up Next Queue */}
          <View style={styles.queueHeader}>
            <Text style={styles.queueTitle}>Up Next ({queue.length})</Text>
            {queue.length > 0 && (
              <TouchableOpacity onPress={clearQueue}>
                <Text style={styles.clearText}>Clear</Text>
              </TouchableOpacity>
            )}
          </View>

          <FlatList
            data={queue}
            keyExtractor={(item, idx) => `${item.trackId}-${idx}`}
            style={styles.queueList}
            ListEmptyComponent={
              <Text style={styles.emptyQueue}>
                Queue is empty. Tap the queue icon on any song to list next songs!
              </Text>
            }
            renderItem={({ item, index }) => (
              <View style={styles.queueRow}>
                <TouchableOpacity
                  style={styles.queueMain}
                  onPress={() => {
                    const remaining = queue.filter((_, i) => i !== index);
                    playTrack(item, remaining);
                  }}
                >
                  <Text style={styles.queueIndex}>{index + 1}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.queueSongTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.queueSongArtist} numberOfLines={1}>
                      {item.artist}
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.qBtn}
                  onPress={() => moveQueueItem(index, index - 1)}
                  disabled={index === 0}
                >
                  <Ionicons
                    name="chevron-up"
                    size={18}
                    color={index === 0 ? COLORS.border : COLORS.textMuted}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.qBtn}
                  onPress={() => moveQueueItem(index, index + 1)}
                  disabled={index === queue.length - 1}
                >
                  <Ionicons
                    name="chevron-down"
                    size={18}
                    color={index === queue.length - 1 ? COLORS.border : COLORS.textMuted}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.qBtn}
                  onPress={() => removeFromQueue(index)}
                >
                  <Ionicons name="close" size={18} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
            )}
          />
        </View>
    </>
  );
}

const styles = StyleSheet.create({
  miniPlayer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceAlt,
    marginHorizontal: 10,
    marginBottom: 8,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  miniThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
  },
  miniInfo: {
    flex: 1,
    marginLeft: 10,
  },
  miniTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  miniArtist: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  miniBtn: {
    padding: 8,
  },
  fullContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
    elevation: 100,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
  },
  fullContainerHidden: {
    opacity: 0,
    zIndex: 0,
    elevation: 0,
    transform: [{ translateY: 9999 }],
  },
  fullHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  fullHeaderLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  mediaBox: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    width: '100%',
  },
  fullArtwork: {
    width: 210,
    height: 210,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
  },
  trackDetails: {
    marginBottom: 12,
  },
  fullTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '700',
  },
  fullArtist: {
    color: COLORS.textMuted,
    fontSize: 14,
    marginTop: 4,
  },
  progressSection: {
    marginBottom: 10,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.surfaceAlt,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  timeText: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    marginVertical: 14,
  },
  ctrlBtn: {
    padding: 10,
  },
  playMainBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  queueTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  clearText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '600',
  },
  queueList: {
    flex: 1,
  },
  emptyQueue: {
    color: COLORS.textMuted,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 24,
  },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  queueMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  queueIndex: {
    color: COLORS.primary,
    fontWeight: '700',
    width: 18,
  },
  queueSongTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
  queueSongArtist: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  qBtn: {
    padding: 6,
  },
});
