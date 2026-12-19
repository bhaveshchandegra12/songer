import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { Track } from '../types/music';

const DOWNLOADS_KEY = 'songer_offline_mp3s';

export interface DownloadedTrack extends Track {
  localUri: string;
  downloadedAt: string;
}

function getDownloadsDir(): Directory {
  const dir = new Directory(Paths.document, 'songer-mp3');
  if (!dir.exists) {
    dir.create({ idempotent: true });
  }
  return dir;
}

export async function getDownloadedTracks(): Promise<DownloadedTrack[]> {
  const raw = await AsyncStorage.getItem(DOWNLOADS_KEY);
  if (!raw) return [];
  try {
    const parsed: DownloadedTrack[] = JSON.parse(raw);
    if (Platform.OS === 'web') {
      return parsed;
    }
    return parsed.filter((item) => {
      try {
        const file = new File(item.localUri);
        return file.exists;
      } catch {
        return false;
      }
    });
  } catch {
    return [];
  }
}

export async function downloadMp3Track(track: Track): Promise<DownloadedTrack> {
  if (track.sourceType !== 'mp3' || !track.audioUrl) {
    throw new Error(
      'YouTube songs cannot be downloaded as MP3 due to YouTube ToS. Only self-hosted / royalty-free MP3 tracks can be downloaded.'
    );
  }

  const safeFile =
    (track.filename || `${track.trackId}.mp3`).replace(/[^a-zA-Z0-9._-]/g, '_');

  let localUri = track.audioUrl;

  if (Platform.OS === 'web') {
    const resp = await fetch(track.audioUrl);
    if (!resp.ok) {
      throw new Error(`Failed to download MP3 (${resp.status})`);
    }
    const blob = await resp.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = safeFile;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  } else {
    const dir = getDownloadsDir();
    const destFile = new File(dir, safeFile);
    const downloadedFile = await File.downloadFileAsync(track.audioUrl, destFile, {
      idempotent: true,
    });
    localUri = downloadedFile.uri;
  }

  const entry: DownloadedTrack = {
    ...track,
    localUri,
    downloadedAt: new Date().toISOString(),
  };

  const existing = await getDownloadedTracks();
  const updated = [entry, ...existing.filter((t) => t.trackId !== track.trackId)];
  await AsyncStorage.setItem(DOWNLOADS_KEY, JSON.stringify(updated));
  return entry;
}

export async function removeDownloadedTrack(trackId: string): Promise<DownloadedTrack[]> {
  const existing = await getDownloadedTracks();
  const target = existing.find((t) => t.trackId === trackId);
  if (target && Platform.OS !== 'web') {
    try {
      const file = new File(target.localUri);
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Ignore cleanup error
    }
  }
  const updated = existing.filter((t) => t.trackId !== trackId);
  await AsyncStorage.setItem(DOWNLOADS_KEY, JSON.stringify(updated));
  return updated;
}
