import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  DownloadedTrack,
  downloadMp3Track,
  getDownloadedTracks,
  removeDownloadedTrack,
} from '../services/downloads';
import { Track } from '../types/music';

interface PlayerContextValue {
  currentTrack: Track | null;
  queue: Track[];
  history: Track[];
  isPlaying: boolean;
  progressSeconds: number;
  durationSeconds: number;
  downloads: DownloadedTrack[];
  downloadingIds: Record<string, boolean>;
  isFullPlayerOpen: boolean;
  setFullPlayerOpen: (open: boolean) => void;
  playTrack: (track: Track, newQueue?: Track[]) => void;
  playNextInQueue: (track: Track) => void;
  addToQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  moveQueueItem: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  togglePlayPause: () => void;
  playNext: () => void;
  playPrevious: () => void;
  seekMp3To: (seconds: number) => void;
  onYouTubeStateChange: (state: string) => void;
  refreshDownloads: () => Promise<void>;
  downloadTrack: (track: Track) => Promise<void>;
  deleteDownload: (trackId: string) => Promise<void>;
  isDownloaded: (trackId: string) => boolean;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [history, setHistory] = useState<Track[]>([]);
  const [ytPlaying, setYtPlaying] = useState(false);
  const [downloads, setDownloads] = useState<DownloadedTrack[]>([]);
  const [downloadingIds, setDownloadingIds] = useState<Record<string, boolean>>({});
  const [isFullPlayerOpen, setFullPlayerOpen] = useState(false);

  const mp3Player = useAudioPlayer(null, {
    updateInterval: 500,
    keepAudioSessionActive: true,
  });
  const mp3Status = useAudioPlayerStatus(mp3Player);
  const handledFinishRef = useRef(false);

  const refreshDownloads = useCallback(async () => {
    const list = await getDownloadedTracks();
    setDownloads(list);
  }, []);

  useEffect(() => {
    refreshDownloads();
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    }).catch(() => {});
  }, [refreshDownloads]);

  const loadAndStartTrack = useCallback(
    (track: Track) => {
      handledFinishRef.current = false;
      setCurrentTrack(track);

      if (track.sourceType === 'mp3') {
        setYtPlaying(false);
        const downloaded = downloads.find((d) => d.trackId === track.trackId);
        const uri = track.localUri || downloaded?.localUri || track.audioUrl;
        if (uri) {
          mp3Player.replace({ uri });
          try {
            mp3Player.setActiveForLockScreen(
              true,
              {
                title: track.title,
                artist: track.artist,
                artworkUrl: track.thumbnailUrl || undefined,
              },
              {
                showSeekForward: true,
                showSeekBackward: true,
              }
            );
          } catch {
            // Lock screen controls may be unavailable on some web browsers
          }
          mp3Player.play();
        }
      } else {
        try {
          mp3Player.pause();
          mp3Player.clearLockScreenControls();
        } catch {
          // Ignore if no source loaded
        }
        setYtPlaying(true);
      }
    },
    [downloads, mp3Player]
  );

  const playTrack = useCallback(
    (track: Track, newQueue?: Track[]) => {
      if (currentTrack) {
        setHistory((prev) => [currentTrack, ...prev].slice(0, 30));
      }
      if (newQueue) {
        setQueue(newQueue);
      }
      loadAndStartTrack(track);
    },
    [currentTrack, loadAndStartTrack]
  );

  const playNext = useCallback(() => {
    setQueue((prevQueue) => {
      if (prevQueue.length === 0) {
        setYtPlaying(false);
        return prevQueue;
      }
      const [next, ...rest] = prevQueue;
      if (currentTrack) {
        setHistory((prevHist) => [currentTrack, ...prevHist].slice(0, 30));
      }
      loadAndStartTrack(next);
      return rest;
    });
  }, [currentTrack, loadAndStartTrack]);

  const playPrevious = useCallback(() => {
    setHistory((prevHist) => {
      if (prevHist.length === 0) return prevHist;
      const [prevTrack, ...rest] = prevHist;
      if (currentTrack) {
        setQueue((q) => [currentTrack, ...q]);
      }
      loadAndStartTrack(prevTrack);
      return rest;
    });
  }, [currentTrack, loadAndStartTrack]);

  useEffect(() => {
    if (
      currentTrack?.sourceType === 'mp3' &&
      mp3Status.didJustFinish &&
      !handledFinishRef.current
    ) {
      handledFinishRef.current = true;
      playNext();
    }
  }, [currentTrack, mp3Status.didJustFinish, playNext]);

  const playNextInQueue = useCallback((track: Track) => {
    setQueue((prev) => [track, ...prev]);
  }, []);

  const addToQueue = useCallback((track: Track) => {
    setQueue((prev) => [...prev, track]);
  }, []);

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const moveQueueItem = useCallback((fromIndex: number, toIndex: number) => {
    setQueue((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length
      ) {
        return prev;
      }
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
  }, []);

  const togglePlayPause = useCallback(() => {
    if (!currentTrack) return;
    if (currentTrack.sourceType === 'mp3') {
      if (mp3Status.playing) {
        mp3Player.pause();
      } else {
        mp3Player.play();
      }
    } else {
      setYtPlaying((p) => !p);
    }
  }, [currentTrack, mp3Player, mp3Status.playing]);

  const seekMp3To = useCallback(
    (seconds: number) => {
      if (currentTrack?.sourceType === 'mp3') {
        mp3Player.seekTo(seconds).catch(() => {});
      }
    },
    [currentTrack, mp3Player]
  );

  const onYouTubeStateChange = useCallback(
    (state: string) => {
      if (state === 'playing') {
        setYtPlaying(true);
      } else if (state === 'paused') {
        setYtPlaying(false);
      } else if (state === 'ended') {
        playNext();
      }
    },
    [playNext]
  );

  const downloadTrack = useCallback(async (track: Track) => {
    setDownloadingIds((prev) => ({ ...prev, [track.trackId]: true }));
    try {
      const saved = await downloadMp3Track(track);
      setDownloads((prev) => [saved, ...prev.filter((d) => d.trackId !== saved.trackId)]);
    } finally {
      setDownloadingIds((prev) => ({ ...prev, [track.trackId]: false }));
    }
  }, []);

  const deleteDownload = useCallback(async (trackId: string) => {
    const updated = await removeDownloadedTrack(trackId);
    setDownloads(updated);
  }, []);

  const isDownloaded = useCallback(
    (trackId: string) => downloads.some((d) => d.trackId === trackId),
    [downloads]
  );

  const isPlaying =
    currentTrack?.sourceType === 'mp3' ? mp3Status.playing : ytPlaying;

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        queue,
        history,
        isPlaying,
        progressSeconds: currentTrack?.sourceType === 'mp3' ? mp3Status.currentTime : 0,
        durationSeconds: currentTrack?.sourceType === 'mp3' ? mp3Status.duration : 0,
        downloads,
        downloadingIds,
        isFullPlayerOpen,
        setFullPlayerOpen,
        playTrack,
        playNextInQueue,
        addToQueue,
        removeFromQueue,
        moveQueueItem,
        clearQueue,
        togglePlayPause,
        playNext,
        playPrevious,
        seekMp3To,
        onYouTubeStateChange,
        refreshDownloads,
        downloadTrack,
        deleteDownload,
        isDownloaded,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}
