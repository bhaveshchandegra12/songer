export type TrackSource = 'youtube' | 'mp3';

export interface Track {
  id?: number;
  trackId: string;
  sourceType: TrackSource;
  title: string;
  artist: string;
  thumbnailUrl: string;
  audioUrl?: string;
  filename?: string;
  duration?: string;
  downloadable?: boolean;
  localUri?: string;
}

export interface User {
  id: number;
  name: string;
  mobile: string;
  email: string;
}

export interface Playlist {
  id: number;
  name: string;
  description: string;
  songCount: number;
  created_at?: string;
}
