import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';
import { InstallAppCard } from './src/components/InstallAppCard';
import { NoticeHost } from './src/components/NoticeHost';
import { PlayerOverlay } from './src/components/PlayerOverlay';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { PlayerProvider } from './src/context/PlayerContext';
import { AuthScreen } from './src/screens/AuthScreen';
import { DownloadsScreen } from './src/screens/DownloadsScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { PlaylistsScreen } from './src/screens/PlaylistsScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { COLORS } from './src/theme/colors';

type TabKey = 'home' | 'search' | 'playlists' | 'downloads';

const TABS: { key: TabKey; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'search', label: 'Search', icon: 'search' },
  { key: 'playlists', label: 'Playlists', icon: 'library' },
  { key: 'downloads', label: 'Offline', icon: 'download' },
];

function MainShell() {
  const { user, loading, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [profileOpen, setProfileOpen] = useState(false);

  if (loading) {
    return (
      <View style={styles.loadingBox}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const userInitial = (user.name || 'U').trim().charAt(0).toUpperCase();

  return (
    <PlayerProvider>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Songer</Text>
          <TouchableOpacity
            style={styles.profilePill}
            onPress={() => setProfileOpen(true)}
            activeOpacity={0.85}
          >
            <View style={styles.profileAvatarSmall}>
              <Text style={styles.profileAvatarSmallText}>{userInitial}</Text>
            </View>
            <Text style={styles.headerSub} numberOfLines={1}>
              {user.name}
            </Text>
            <Ionicons name="chevron-down" size={14} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        <Modal
          visible={profileOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setProfileOpen(false)}
        >
          <TouchableOpacity
            style={styles.profileBackdrop}
            activeOpacity={1}
            onPress={() => setProfileOpen(false)}
          >
            <TouchableOpacity
              style={styles.profileSheet}
              activeOpacity={1}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.profileSheetHeader}>
                <Text style={styles.profileSheetTitle}>Profile</Text>
                <TouchableOpacity onPress={() => setProfileOpen(false)}>
                  <Ionicons name="close" size={22} color={COLORS.text} />
                </TouchableOpacity>
              </View>

              <View style={styles.profileInfoCard}>
                <View style={styles.profileAvatarLg}>
                  <Text style={styles.profileAvatarLgText}>{userInitial}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.profileName}>{user.name}</Text>
                  <Text style={styles.profileMeta}>{user.mobile}</Text>
                  <Text style={styles.profileMeta}>{user.email}</Text>
                </View>
              </View>

              <InstallAppCard compact />

              <TouchableOpacity
                style={styles.profileLogoutBtn}
                onPress={async () => {
                  setProfileOpen(false);
                  await logout();
                }}
              >
                <Ionicons name="log-out-outline" size={20} color={COLORS.danger} />
                <Text style={styles.profileLogoutText}>Logout</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        <View style={styles.body}>
          {activeTab === 'home' && <HomeScreen />}
          {activeTab === 'search' && <SearchScreen />}
          {activeTab === 'playlists' && <PlaylistsScreen />}
          {activeTab === 'downloads' && <DownloadsScreen />}
        </View>

        <PlayerOverlay />

        <View style={styles.tabBar}>
          {TABS.map((tab) => {
            const focused = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={styles.tabItem}
                onPress={() => setActiveTab(tab.key)}
              >
                <Ionicons
                  name={tab.icon}
                  size={21}
                  color={focused ? COLORS.primary : COLORS.textMuted}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    { color: focused ? COLORS.primary : COLORS.textMuted },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </SafeAreaView>
    </PlayerProvider>
  );
}

export default function App() {
  const safeInitialMetrics = initialWindowMetrics ?? {
    frame: { x: 0, y: 0, width: 0, height: 0 },
    insets: { top: 0, left: 0, right: 0, bottom: 0 },
  };

  return (
    <SafeAreaProvider
      initialMetrics={safeInitialMetrics}
      style={{ flex: 1, backgroundColor: COLORS.bg }}
    >
      <AuthProvider>
        <StatusBar style="light" />
        <MainShell />
        <NoticeHost />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingBox: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
  },
  headerSub: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
    maxWidth: 120,
  },
  profilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    paddingVertical: 5,
    paddingLeft: 6,
    paddingRight: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  profileAvatarSmall: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarSmallText: {
    color: '#062010',
    fontSize: 12,
    fontWeight: '800',
  },
  profileBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  profileSheet: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  profileSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  profileSheetTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  profileInfoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  profileAvatarLg: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarLgText: {
    color: '#062010',
    fontSize: 22,
    fontWeight: '800',
  },
  profileName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  profileMeta: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  profileLogoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderRadius: 12,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.45)',
  },
  profileLogoutText: {
    color: COLORS.danger,
    fontSize: 15,
    fontWeight: '700',
  },
  body: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
});
