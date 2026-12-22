import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { Playlist, Track, User } from '../types/music';

const TOKEN_KEY = 'songer_auth_token';
const USER_KEY = 'songer_auth_user';
const SERVER_URL_KEY = 'songer_server_url';

export function getDefaultServerUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const { hostname, origin } = window.location;
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
      return origin;
    }
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:4000';
  }
  return 'http://localhost:4000';
}

let cachedServerUrl: string | null = null;
let cachedToken: string | null = null;

export async function getServerUrl(): Promise<string> {
  if (cachedServerUrl) return cachedServerUrl;
  const saved = await AsyncStorage.getItem(SERVER_URL_KEY);
  cachedServerUrl = saved ? saved.replace(/\/+$/, '') : getDefaultServerUrl();
  return cachedServerUrl;
}

export async function setServerUrl(url: string): Promise<string> {
  const cleaned = url.trim().replace(/\/+$/, '');
  cachedServerUrl = cleaned;
  await AsyncStorage.setItem(SERVER_URL_KEY, cleaned);
  return cleaned;
}

export async function getStoredAuth(): Promise<{ token: string | null; user: User | null }> {
  const [token, rawUser] = await Promise.all([
    AsyncStorage.getItem(TOKEN_KEY),
    AsyncStorage.getItem(USER_KEY),
  ]);
  cachedToken = token;
  let user: User | null = null;
  if (rawUser) {
    try {
      user = JSON.parse(rawUser);
    } catch {
      user = null;
    }
  }
  return { token, user };
}

export async function saveStoredAuth(token: string, user: User): Promise<void> {
  cachedToken = token;
  await Promise.all([
    AsyncStorage.setItem(TOKEN_KEY, token),
    AsyncStorage.setItem(USER_KEY, JSON.stringify(user)),
  ]);
}

export async function clearStoredAuth(): Promise<void> {
  cachedToken = null;
  await Promise.all([
    AsyncStorage.removeItem(TOKEN_KEY),
    AsyncStorage.removeItem(USER_KEY),
  ]);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const baseUrl = await getServerUrl();
  const token = cachedToken ?? (await AsyncStorage.getItem(TOKEN_KEY));

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data as T;
}

export const api = {
  register(payload: { name: string; mobile: string; email: string; password: string }) {
    return request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { identifier: string; password: string }) {
    return request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  me() {
    return request<{ user: User }>('/api/auth/me');
  },

  getTrending() {
    return request<{
      apiConfigured: boolean;
      youtubeError?: string;
      youtubeTracks: Track[];
      latestTracks?: Track[];
      suggestedTracks?: Track[];
      suggestionReason?: string;
      playlistTracks?: Track[];
      mp3Tracks: Track[];
    }>('/api/songs/trending');
  },

  searchSongs(query: string) {
    return request<{
      apiConfigured: boolean;
      message?: string;
      tracks: Track[];
    }>(`/api/songs/search?q=${encodeURIComponent(query)}`);
  },

  getSearchSuggestions(query = '') {
    return request<{
      suggestions: string[];
      source?: string;
    }>(`/api/songs/suggestions?q=${encodeURIComponent(query)}`);
  },

  getPlaylists() {
    return request<{ playlists: Playlist[] }>('/api/playlists');
  },

  createPlaylist(name: string, description = '') {
    return request<{ playlist: Playlist }>('/api/playlists', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    });
  },

  deletePlaylist(playlistId: number) {
    return request<{ deleted: boolean }>(`/api/playlists/${playlistId}`, {
      method: 'DELETE',
    });
  },

  getPlaylistSongs(playlistId: number) {
    return request<{ playlist: Playlist; songs: Track[] }>(`/api/playlists/${playlistId}/songs`);
  },

  addSongToPlaylist(playlistId: number, track: Track) {
    return request<{ added: boolean }>(`/api/playlists/${playlistId}/songs`, {
      method: 'POST',
      body: JSON.stringify({
        trackId: track.trackId,
        sourceType: track.sourceType,
        title: track.title,
        artist: track.artist,
        thumbnailUrl: track.thumbnailUrl,
        audioUrl: track.audioUrl || '',
        duration: track.duration || '',
      }),
    });
  },

  removeSongFromPlaylist(playlistId: number, songRowId: number) {
    return request<{ deleted: boolean }>(`/api/playlists/${playlistId}/songs/${songRowId}`, {
      method: 'DELETE',
    });
  },
};
