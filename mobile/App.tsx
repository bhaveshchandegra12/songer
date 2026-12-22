import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import {
  ActivityIndicator,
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
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('home');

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

  return (
    <PlayerProvider>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Songer</Text>
          <Text style={styles.headerSub}>Hi, {user.name}</Text>
        </View>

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
    color: COLORS.textMuted,
    fontSize: 13,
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
