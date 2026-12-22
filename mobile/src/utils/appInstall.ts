import { useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const listeners = new Set<() => void>();
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedState = false;
let initialized = false;

function notify() {
  for (const fn of listeners) {
    fn();
  }
}

function initWebInstallListener() {
  if (initialized || Platform.OS !== 'web' || typeof window === 'undefined') {
    return;
  }
  initialized = true;

  // Ensure web app manifest link exists without replacing Expo's generated index.html
  if (typeof document !== 'undefined' && !document.querySelector('link[rel="manifest"]')) {
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = '/manifest.json';
    document.head.appendChild(link);
  }

  try {
    installedState =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((window.navigator as any)?.standalone);
  } catch {
    installedState = false;
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installedState = true;
    notify();
  });
}

initWebInstallListener();

export function getApkDownloadUrl(): string {
  const raw =
    typeof process !== 'undefined' ? (process.env?.EXPO_PUBLIC_APK_URL || '') : '';
  return String(raw).trim();
}

export function useAppInstall() {
  const [, forceUpdate] = useState(0);
  const apkUrl = getApkDownloadUrl();
  const isWeb = Platform.OS === 'web';

  useEffect(() => {
    if (!isWeb) return undefined;
    initWebInstallListener();
    const cb = () => forceUpdate((n) => n + 1);
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  }, [isWeb]);

  const installApp = async (): Promise<'accepted' | 'dismissed' | 'manual'> => {
    if (!isWeb) return 'manual';
    if (!deferredPrompt) return 'manual';

    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      deferredPrompt = null;
      if (choice.outcome === 'accepted') {
        installedState = true;
      }
      notify();
      return choice.outcome;
    } catch {
      return 'manual';
    }
  };

  const openApkDownload = async () => {
    if (!apkUrl) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(apkUrl, '_blank', 'noopener,noreferrer');
    } else {
      await Linking.openURL(apkUrl).catch(() => {});
    }
  };

  return {
    isWeb,
    apkUrl,
    canPromptInstall: Boolean(deferredPrompt),
    isInstalled: installedState,
    installApp,
    openApkDownload,
  };
}
