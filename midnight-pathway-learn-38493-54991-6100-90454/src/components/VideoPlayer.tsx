
import { useState, useRef, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Play, Pause, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

interface VideoPlayerProps {
  videoId: string;
  embedCode: string;
  title: string;
  duration: string;
}

interface WatchData {
  userId: string;
  videoId: string;
  watchedSeconds: number;
  totalSeconds: number;
  percentWatched: number;
  lastWatchedAt: string;
}

const VideoPlayer = ({ videoId, embedCode, title, duration }: VideoPlayerProps) => {
  const { user } = useAuth();
  const [watchedTime, setWatchedTime] = useState(0);

  // Load saved watch progress
  useEffect(() => {
    if (user) {
      const savedProgress = localStorage.getItem(`video_progress_${user.id}_${videoId}`);
      if (savedProgress) {
        const data: WatchData = JSON.parse(savedProgress);
        setWatchedTime(data.watchedSeconds);
      }
    }
  }, [user, videoId]);

  // Save watch progress
  const saveWatchProgress = (watchedSeconds: number, totalSeconds: number) => {
    if (user) {
      const watchData: WatchData = {
        userId: user.id,
        videoId,
        watchedSeconds,
        totalSeconds,
        percentWatched: (watchedSeconds / totalSeconds) * 100,
        lastWatchedAt: new Date().toISOString()
      };
      
      localStorage.setItem(`video_progress_${user.id}_${videoId}`, JSON.stringify(watchData));
      
      // Also save to analytics
      const analytics = JSON.parse(localStorage.getItem('video_analytics') || '[]');
      const existingIndex = analytics.findIndex((a: WatchData) => 
        a.userId === user.id && a.videoId === videoId
      );
      
      if (existingIndex >= 0) {
        analytics[existingIndex] = watchData;
      } else {
        analytics.push(watchData);
      }
      
      localStorage.setItem('video_analytics', JSON.stringify(analytics));
    }
  };

  // Extract ScreenPal ID from embed code
  const extractScreenPalId = (embedCode: string): string => {
    const match = embedCode.match(/data-id="([^"]+)"/);
    return match ? match[1] : '';
  };

  // Create ScreenPal embed HTML
  const createScreenPalEmbed = (screenpalId: string): string => {
    return `
      <div class="sp-embed-player" data-id="${screenpalId}" style="width: 100%; height: 100%; position: relative;">
        <script src="https://go.screenpal.com/player/appearance/${screenpalId}"></script>
        <iframe width="100%" height="100%" style="border:0; position: absolute; top: 0; left: 0;" scrolling="no" src="https://go.screenpal.com/player/${screenpalId}?width=100%&height=100%&ff=1&title=0" allowfullscreen="true"></iframe>
      </div>
    `;
  };

  const screenpalId = extractScreenPalId(embedCode);
  const isValidScreenPal = screenpalId !== '';

  return (
    <Card className="border-0 shadow-lg rounded-2xl overflow-hidden">
      <div className="relative bg-black aspect-video">
        {isValidScreenPal ? (
          <div 
            className="w-full h-full relative"
            style={{ position: 'relative', width: '100%', height: '100%' }}
            dangerouslySetInnerHTML={{ 
              __html: embedCode.replace(
                /style="[^"]*"/g,
                'style="border:0;width:100%;height:100%;position:absolute;top:0;left:0;"'
              ).replace(
                /<div class="sp-embed-player"[^>]*>/g,
                '<div class="sp-embed-player" style="width:100%;height:100%;position:relative;"'
              )
            }}
          />
        ) : embedCode ? (
          <div 
            className="w-full h-full relative"
            style={{ position: 'relative', width: '100%', height: '100%' }}
            dangerouslySetInnerHTML={{ __html: embedCode }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-white">
            <div className="text-center">
              <Play className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <p className="text-lg">No video embed provided</p>
            </div>
          </div>
        )}
      </div>
      
      <div className="p-4">
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        <p className="text-sm text-gray-600">{duration}</p>
        {isValidScreenPal && (
          <Badge className="mt-2 bg-blue-100 text-blue-800 border-0">
            ScreenPal Video
          </Badge>
        )}
      </div>
    </Card>
  );
};

export default VideoPlayer;
