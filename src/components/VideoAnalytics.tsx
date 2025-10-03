
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Clock, Users, Play, TrendingUp } from 'lucide-react';

interface WatchData {
  userId: string;
  videoId: string;
  watchedSeconds: number;
  totalSeconds: number;
  percentWatched: number;
  lastWatchedAt: string;
}

interface VideoStats {
  videoId: string;
  title: string;
  totalViews: number;
  totalWatchHours: number;
  averageWatchPercent: number;
  completionRate: number;
}

const VideoAnalytics = () => {
  const [analytics, setAnalytics] = useState<WatchData[]>([]);
  const [videoStats, setVideoStats] = useState<VideoStats[]>([]);

  useEffect(() => {
    // Load analytics data from localStorage
    const savedAnalytics = JSON.parse(localStorage.getItem('video_analytics') || '[]');
    setAnalytics(savedAnalytics);

    // Process data to generate video statistics
    const processedStats = processVideoAnalytics(savedAnalytics);
    setVideoStats(processedStats);
  }, []);

  const processVideoAnalytics = (data: WatchData[]): VideoStats[] => {
    const videoGroups = data.reduce((acc, item) => {
      if (!acc[item.videoId]) {
        acc[item.videoId] = [];
      }
      acc[item.videoId].push(item);
      return acc;
    }, {} as Record<string, WatchData[]>);

    return Object.entries(videoGroups).map(([videoId, watches]) => {
      const totalViews = watches.length;
      const totalWatchHours = watches.reduce((sum, watch) => sum + (watch.watchedSeconds / 3600), 0);
      const averageWatchPercent = watches.reduce((sum, watch) => sum + watch.percentWatched, 0) / totalViews;
      const completionRate = watches.filter(watch => watch.percentWatched >= 90).length / totalViews * 100;

      return {
        videoId,
        title: `Video ${videoId}`, // In real app, you'd get this from video metadata
        totalViews,
        totalWatchHours: Math.round(totalWatchHours * 100) / 100,
        averageWatchPercent: Math.round(averageWatchPercent),
        completionRate: Math.round(completionRate)
      };
    });
  };

  const getTotalStats = () => {
    const totalViews = analytics.length;
    const totalWatchHours = analytics.reduce((sum, item) => sum + (item.watchedSeconds / 3600), 0);
    const avgWatchPercent = analytics.length > 0 
      ? analytics.reduce((sum, item) => sum + item.percentWatched, 0) / analytics.length
      : 0;
    const uniqueUsers = new Set(analytics.map(item => item.userId)).size;

    return {
      totalViews,
      totalWatchHours: Math.round(totalWatchHours * 100) / 100,
      avgWatchPercent: Math.round(avgWatchPercent),
      uniqueUsers
    };
  };

  const stats = getTotalStats();

  const chartData = videoStats.map(video => ({
    name: video.title,
    views: video.totalViews,
    watchHours: video.totalWatchHours,
    completion: video.completionRate
  }));

  const pieData = [
    { name: 'Completed (90%+)', value: analytics.filter(a => a.percentWatched >= 90).length, color: '#10B981' },
    { name: 'Partially Watched', value: analytics.filter(a => a.percentWatched >= 25 && a.percentWatched < 90).length, color: '#F59E0B' },
    { name: 'Barely Watched', value: analytics.filter(a => a.percentWatched < 25).length, color: '#EF4444' }
  ];

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <div className="grid md:grid-cols-4 gap-6">
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Views</CardTitle>
            <Play className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalViews}</div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Watch Hours</CardTitle>
            <Clock className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalWatchHours}h</div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg. Watch %</CardTitle>
            <TrendingUp className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.avgWatchPercent}%</div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Unique Users</CardTitle>
            <Users className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.uniqueUsers}</div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader>
            <CardTitle>Video Performance</CardTitle>
            <CardDescription>Views and watch hours by video</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="views" fill="#3B82F6" />
                <Bar dataKey="watchHours" fill="#10B981" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader>
            <CardTitle>Watch Completion</CardTitle>
            <CardDescription>Distribution of video completion rates</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={120}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex justify-center space-x-4 mt-4">
              {pieData.map((entry, index) => (
                <div key={index} className="flex items-center">
                  <div 
                    className="w-3 h-3 rounded-full mr-2"
                    style={{ backgroundColor: entry.color }}
                  />
                  <span className="text-sm text-gray-600">{entry.name}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Video Details */}
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle>Individual Video Analytics</CardTitle>
          <CardDescription>Detailed performance metrics for each video</CardDescription>
        </CardHeader>
        <CardContent>
          {videoStats.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No video analytics available yet
            </div>
          ) : (
            <div className="space-y-4">
              {videoStats.map((video) => (
                <div key={video.videoId} className="p-4 border border-gray-200 rounded-xl">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold text-gray-900">{video.title}</h4>
                    <div className="flex space-x-2">
                      <Badge className="bg-blue-100 text-blue-800 border-0 rounded-lg">
                        {video.totalViews} views
                      </Badge>
                      <Badge className="bg-green-100 text-green-800 border-0 rounded-lg">
                        {video.totalWatchHours}h watched
                      </Badge>
                    </div>
                  </div>
                  
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-gray-700">Average Watch Percentage</span>
                        <span className="text-sm text-gray-600">{video.averageWatchPercent}%</span>
                      </div>
                      <Progress value={video.averageWatchPercent} className="h-2" />
                    </div>
                    
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-gray-700">Completion Rate</span>
                        <span className="text-sm text-gray-600">{video.completionRate}%</span>
                      </div>
                      <Progress value={video.completionRate} className="h-2" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default VideoAnalytics;
