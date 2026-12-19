import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS } from '../theme/colors';
import { Track } from '../types/music';

interface TrackRowProps {
  track: Track;
  isActive?: boolean;
  isDownloaded?: boolean;
  isDownloading?: boolean;
  onPlay: () => void;
  onPlayNext: () => void;
  onAddToQueue: () => void;
  onAddToPlaylist: () => void;
  onDownload?: () => void;
  onRemove?: () => void;
}

export function TrackRow({
  track,
  isActive,
  isDownloaded,
  isDownloading,
  onPlay,
  onPlayNext,
  onAddToQueue,
  onAddToPlaylist,
  onDownload,
  onRemove,
}: TrackRowProps) {
  return (
    <TouchableOpacity
      style={[styles.card, isActive && styles.activeCard]}
      onPress={onPlay}
      activeOpacity={0.8}
    >
      <Image
        source={{
          uri: track.thumbnailUrl || 'https://picsum.photos/seed/songer/200/200',
        }}
        style={styles.thumb}
      />

      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={1}>
          {track.title}
        </Text>
        <View style={styles.metaRow}>
          <View
            style={[
              styles.badge,
              track.sourceType === 'mp3' ? styles.mp3Badge : styles.ytBadge,
            ]}
          >
            <Text style={styles.badgeText}>
              {track.sourceType === 'mp3' ? 'MP3' : 'YOUTUBE'}
            </Text>
          </View>
          <Text style={styles.artist} numberOfLines={1}>
            {track.artist}
            {track.duration ? ` • ${track.duration}` : ''}
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={onPlayNext}
          accessibilityLabel="Play next"
        >
          <Ionicons name="play-skip-forward-outline" size={18} color={COLORS.text} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.iconBtn}
          onPress={onAddToQueue}
          accessibilityLabel="Add to queue"
        >
          <Ionicons name="list-outline" size={18} color={COLORS.text} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.iconBtn}
          onPress={onAddToPlaylist}
          accessibilityLabel="Add to playlist"
        >
          <Ionicons name="add-circle-outline" size={19} color={COLORS.primary} />
        </TouchableOpacity>

        {onDownload && (
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={onDownload}
            disabled={isDownloading}
            accessibilityLabel="Download MP3"
          >
            {isDownloading ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <Ionicons
                name={isDownloaded ? 'checkmark-circle' : 'download-outline'}
                size={19}
                color={
                  isDownloaded
                    ? COLORS.primary
                    : track.sourceType === 'mp3'
                    ? COLORS.text
                    : COLORS.textMuted
                }
              />
            )}
          </TouchableOpacity>
        )}

        {onRemove && (
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={onRemove}
            accessibilityLabel="Remove"
          >
            <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  activeCard: {
    borderColor: COLORS.primary,
    backgroundColor: '#13241E',
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
  },
  info: {
    flex: 1,
    marginLeft: 10,
    marginRight: 6,
  },
  title: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginRight: 6,
  },
  ytBadge: {
    backgroundColor: 'rgba(255, 77, 109, 0.2)',
  },
  mp3Badge: {
    backgroundColor: 'rgba(29, 185, 84, 0.2)',
  },
  badgeText: {
    color: COLORS.text,
    fontSize: 9,
    fontWeight: '700',
  },
  artist: {
    color: COLORS.textMuted,
    fontSize: 12,
    flexShrink: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    padding: 6,
  },
});
