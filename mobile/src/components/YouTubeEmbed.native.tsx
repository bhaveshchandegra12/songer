import React from 'react';
import YoutubePlayer from 'react-native-youtube-iframe';
import type { YouTubeEmbedProps } from './YouTubeEmbed';

export function YouTubeEmbed({
  videoId,
  playing,
  height,
  onChangeState,
}: YouTubeEmbedProps) {
  return (
    <YoutubePlayer
      height={height}
      play={playing}
      videoId={videoId}
      onChangeState={onChangeState}
    />
  );
}
