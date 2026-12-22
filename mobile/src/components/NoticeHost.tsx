import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';
import { NoticePayload, NoticeVariant, subscribeNotice } from '../utils/notify';

const VARIANT_META: Record<
  NoticeVariant,
  {
    color: string;
    softBg: string;
    borderColor: string;
    icon: keyof typeof Ionicons.glyphMap;
  }
> = {
  success: {
    color: COLORS.primary,
    softBg: 'rgba(29, 185, 84, 0.16)',
    borderColor: 'rgba(29, 185, 84, 0.42)',
    icon: 'checkmark-circle',
  },
  error: {
    color: COLORS.danger,
    softBg: 'rgba(239, 68, 68, 0.16)',
    borderColor: 'rgba(239, 68, 68, 0.45)',
    icon: 'alert-circle',
  },
  warning: {
    color: COLORS.warning,
    softBg: 'rgba(245, 158, 11, 0.16)',
    borderColor: 'rgba(245, 158, 11, 0.45)',
    icon: 'information-circle',
  },
  info: {
    color: '#38BDF8',
    softBg: 'rgba(56, 189, 248, 0.16)',
    borderColor: 'rgba(56, 189, 248, 0.42)',
    icon: 'notifications',
  },
};

export function NoticeHost() {
  const insets = useSafeAreaInsets();
  const [notice, setNotice] = useState<NoticePayload | null>(null);

  const translateY = useRef(new Animated.Value(-90)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(1)).current;
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeIdRef = useRef<number | null>(null);
  const useNative = Platform.OS !== 'web';

  const clearTimer = () => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };

  const dismiss = useCallback(() => {
    clearTimer();
    const closingId = activeIdRef.current;
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: -90,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: useNative,
      }),
    ]).start(() => {
      if (activeIdRef.current === closingId) {
        activeIdRef.current = null;
        setNotice(null);
      }
    });
  }, [opacity, translateY, useNative]);

  useEffect(() => {
    const unsubscribe = subscribeNotice((incoming) => {
      clearTimer();
      translateY.stopAnimation();
      opacity.stopAnimation();
      progress.stopAnimation();

      activeIdRef.current = incoming.id;
      setNotice(incoming);

      translateY.setValue(-90);
      opacity.setValue(0);
      progress.setValue(1);

      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          friction: 8,
          tension: 70,
          useNativeDriver: useNative,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: useNative,
        }),
      ]).start();

      Animated.timing(progress, {
        toValue: 0,
        duration: incoming.durationMs,
        easing: Easing.linear,
        useNativeDriver: false,
      }).start();

      hideTimerRef.current = setTimeout(() => {
        if (activeIdRef.current === incoming.id) {
          dismiss();
        }
      }, incoming.durationMs);
    });

    return () => {
      clearTimer();
      unsubscribe();
    };
  }, [dismiss, opacity, progress, translateY, useNative]);

  if (!notice) {
    return null;
  }

  const meta = VARIANT_META[notice.variant];
  const progressWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { top: Math.max(insets.top, 12) + 6 }]}
    >
      <Animated.View
        style={[
          styles.card,
          {
            borderColor: meta.borderColor,
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <View style={[styles.accentBar, { backgroundColor: meta.color }]} />

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={dismiss}
          style={styles.contentRow}
        >
          <View style={[styles.iconBadge, { backgroundColor: meta.softBg }]}>
            <Ionicons name={meta.icon} size={20} color={meta.color} />
          </View>

          <View style={styles.textWrap}>
            <Text style={styles.title} numberOfLines={1}>
              {notice.title}
            </Text>
            <Text style={styles.message} numberOfLines={3}>
              {notice.message}
            </Text>
          </View>

          <TouchableOpacity
            onPress={dismiss}
            hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
            style={styles.closeBtn}
            accessibilityLabel="Dismiss notification"
          >
            <Ionicons name="close" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        </TouchableOpacity>

        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressFill,
              {
                width: progressWidth,
                backgroundColor: meta.color,
              },
            ]}
          />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 9999,
    elevation: 9999,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#111827',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 16,
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingLeft: 16,
    paddingRight: 12,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  textWrap: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  message: {
    color: '#CBD5E1',
    fontSize: 12.5,
    lineHeight: 17,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
    borderRadius: 12,
  },
  progressTrack: {
    height: 3,
    width: '100%',
    backgroundColor: 'rgba(148, 163, 184, 0.14)',
  },
  progressFill: {
    height: '100%',
  },
});
