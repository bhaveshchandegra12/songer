import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';

export interface YouTubeEmbedProps {
  videoId: string;
  playing: boolean;
  height: number;
  onChangeState: (state: string) => void;
}

export function YouTubeEmbed({
  videoId,
  playing,
  height,
  onChangeState,
}: YouTubeEmbedProps) {
  const iframeRef = useRef<any>(null);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe?.contentWindow) return;

    iframe.contentWindow.postMessage(
      JSON.stringify({
        event: 'command',
        func: playing ? 'playVideo' : 'pauseVideo',
        args: [],
      }),
      '*'
    );
  }, [playing, videoId]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') return;
      try {
        const parsed = JSON.parse(event.data);
        if (parsed.event === 'infoDelivery' && typeof parsed.info?.playerState === 'number') {
          if (parsed.info.playerState === 0) onChangeState('ended');
          else if (parsed.info.playerState === 1) onChangeState('playing');
          else if (parsed.info.playerState === 2) onChangeState('paused');
        }
      } catch {
        // Ignore non-JSON messages
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('message', handleMessage);
      return () => window.removeEventListener('message', handleMessage);
    }
    return undefined;
  }, [onChangeState]);

  const src = `https://www.youtube.com/embed/${videoId}?autoplay=1&enablejsapi=1&rel=0`;

  return (
    <View style={{ width: '100%', height, borderRadius: 14, overflow: 'hidden' }}>
      {/* @ts-ignore - web iframe */}
      <iframe
        ref={iframeRef}
        width="100%"
        height="100%"
        src={src}
        allow="autoplay; encrypted-media"
        allowFullScreen
        onLoad={() => {
          try {
            iframeRef.current?.contentWindow?.postMessage(
              JSON.stringify({ event: 'listening' }),
              '*'
            );
          } catch {
            // Ignore
          }
        }}
        style={{ border: 0 }}
      />
    </View>
  );
}
