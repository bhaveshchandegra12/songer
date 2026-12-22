import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS } from '../theme/colors';
import { useAppInstall } from '../utils/appInstall';
import { showNotice } from '../utils/notify';

interface InstallAppCardProps {
  compact?: boolean;
}

export function InstallAppCard({ compact = false }: InstallAppCardProps) {
  const { isWeb, apkUrl, canPromptInstall, isInstalled, installApp, openApkDownload } =
    useAppInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (!isWeb && !apkUrl) {
    return null;
  }

  const handleInstallPress = async () => {
    if (isInstalled && !apkUrl) {
      showNotice('Already Installed', 'Songer is already installed on your device.', 'info');
      return;
    }

    if (canPromptInstall) {
      const outcome = await installApp();
      if (outcome === 'accepted') {
        showNotice('App Installed', 'Songer has been added to your device!', 'success');
      }
      return;
    }

    if (apkUrl) {
      await openApkDownload();
      return;
    }

    setGuideOpen(true);
  };

  return (
    <>
      <TouchableOpacity
        style={[styles.card, compact && styles.cardCompact]}
        onPress={handleInstallPress}
        activeOpacity={0.85}
      >
        <View style={styles.iconCircle}>
          <Ionicons
            name={isInstalled && !apkUrl ? 'checkmark-circle' : 'download-outline'}
            size={20}
            color="#062010"
          />
        </View>
        <View style={styles.textWrap}>
          <Text style={styles.title}>
            {isInstalled && !apkUrl
              ? 'Songer App Installed'
              : apkUrl && !canPromptInstall
              ? 'Download Songer App (APK)'
              : 'Download / Install App'}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {isInstalled && !apkUrl
              ? 'Running in standalone app mode'
              : canPromptInstall
              ? 'Install directly on your phone or desktop'
              : 'Add Songer to your Home Screen or Desktop'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
      </TouchableOpacity>

      {apkUrl && canPromptInstall && (
        <TouchableOpacity style={styles.apkLink} onPress={openApkDownload}>
          <Ionicons name="logo-android" size={15} color={COLORS.textMuted} />
          <Text style={styles.apkLinkText}>Or download Android APK directly</Text>
        </TouchableOpacity>
      )}

      <Modal
        visible={guideOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setGuideOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Install Songer App</Text>
              <TouchableOpacity onPress={() => setGuideOpen(false)}>
                <Ionicons name="close" size={22} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.stepRow}>
              <View style={styles.stepBadge}>
                <Ionicons name="logo-android" size={18} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>Android (Chrome)</Text>
                <Text style={styles.stepText}>
                  Tap the 3-dot menu (⋮) → "Install app" or "Add to Home screen".
                </Text>
              </View>
            </View>

            <View style={styles.stepRow}>
              <View style={styles.stepBadge}>
                <Ionicons name="logo-apple" size={18} color={COLORS.text} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>iPhone / iPad (Safari)</Text>
                <Text style={styles.stepText}>
                  Tap the Share icon → scroll down → "Add to Home Screen".
                </Text>
              </View>
            </View>

            <View style={styles.stepRow}>
              <View style={styles.stepBadge}>
                <Ionicons name="laptop-outline" size={18} color="#38BDF8" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>Desktop (Chrome / Edge)</Text>
                <Text style={styles.stepText}>
                  Click the Install icon inside the browser address bar (top right).
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.gotItBtn}
              onPress={() => setGuideOpen(false)}
            >
              <Text style={styles.gotItText}>Got it</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(29, 185, 84, 0.12)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: 'rgba(29, 185, 84, 0.45)',
    marginTop: 14,
  },
  cardCompact: {
    marginTop: 0,
    marginBottom: 14,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.primary,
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
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    marginTop: 2,
  },
  apkLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  apkLinkText: {
    color: COLORS.textMuted,
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.68)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 14,
  },
  stepBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 2,
  },
  stepText: {
    color: COLORS.textMuted,
    fontSize: 12.5,
    lineHeight: 18,
  },
  gotItBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  gotItText: {
    color: '#062010',
    fontSize: 14,
    fontWeight: '800',
  },
});
