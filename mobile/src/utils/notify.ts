import { Alert, Platform } from 'react-native';

export type NoticeVariant = 'success' | 'error' | 'warning' | 'info';

export interface NoticePayload {
  id: number;
  title: string;
  message: string;
  variant: NoticeVariant;
  durationMs: number;
}

type NoticeListener = (notice: NoticePayload) => void;

const listeners = new Set<NoticeListener>();
let nextNoticeId = 1;

function inferVariant(title: string): NoticeVariant {
  const t = title.toLowerCase();
  if (
    t.includes('error') ||
    t.includes('fail') ||
    t.includes('invalid') ||
    t.includes('wrong')
  ) {
    return 'error';
  }
  if (
    t.includes('warning') ||
    t.includes('info') ||
    t.includes('limit') ||
    t.includes('offline')
  ) {
    return 'warning';
  }
  if (
    t.includes('saved') ||
    t.includes('downloaded') ||
    t.includes('updated') ||
    t.includes('queued') ||
    t.includes('up next') ||
    t.includes('created') ||
    t.includes('success') ||
    t.includes('added')
  ) {
    return 'success';
  }
  return 'info';
}

export function subscribeNotice(listener: NoticeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function showNotice(
  title: string,
  message: string,
  variant?: NoticeVariant,
  durationMs?: number
) {
  const resolvedVariant = variant ?? inferVariant(title);
  const resolvedDuration =
    durationMs ??
    (resolvedVariant === 'error' || resolvedVariant === 'warning' ? 4500 : 3200);

  if (listeners.size === 0) {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && typeof window.alert === 'function') {
        window.alert(`${title}: ${message}`);
      }
    } else {
      Alert.alert(title, message);
    }
    return;
  }

  const payload: NoticePayload = {
    id: nextNoticeId++,
    title,
    message,
    variant: resolvedVariant,
    durationMs: resolvedDuration,
  };

  for (const listener of listeners) {
    listener(payload);
  }
}
