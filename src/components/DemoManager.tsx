import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Video, X, Save, Eye, Plus, Trash2 } from 'lucide-react';

const DemoManager = () => {
  const { toast } = useToast();
  const [demoVideos, setDemoVideos] = useState(() => {
    const saved = localStorage.getItem('demo_videos');
    return saved ? JSON.parse(saved) : [];
  });
  const [newVideoTitle, setNewVideoTitle] = useState('');
  const [newVideoEmbedCode, setNewVideoEmbedCode] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [previewVideo, setPreviewVideo] = useState(null);

  const validateIframeEmbed = (embedCode: string): boolean => {
    const iframeRegex = /<iframe[^>]+src\s*=\s*["']([^"']+)["'][^>]*>/i;
    return iframeRegex.test(embedCode.trim());
  };

  const handleAddDemoVideo = () => {
    if (!newVideoTitle.trim()) {
      toast({
        title: "Error",
        description: "Please enter a title for the demo video."
      });
      return;
    }

    if (!newVideoEmbedCode.trim()) {
      toast({
        title: "Error",
        description: "Please enter demo video embed code."
      });
      return;
    }

    if (!validateIframeEmbed(newVideoEmbedCode)) {
      toast({
        title: "Error",
        description: "Please enter a valid iframe embed code."
      });
      return;
    }

    const newVideo = {
      id: `demo-${Date.now()}`,
      title: newVideoTitle.trim(),
      embedCode: newVideoEmbedCode.trim(),
      createdAt: new Date().toISOString()
    };

    const updatedVideos = [...demoVideos, newVideo];
    setDemoVideos(updatedVideos);
    localStorage.setItem('demo_videos', JSON.stringify(updatedVideos));

    toast({
      title: "Demo video added!",
      description: "The demo video has been successfully added."
    });

    setNewVideoTitle('');
    setNewVideoEmbedCode('');
  };

  const handleDeleteVideo = (videoId: string) => {
    const updatedVideos = demoVideos.filter(video => video.id !== videoId);
    setDemoVideos(updatedVideos);
    localStorage.setItem('demo_videos', JSON.stringify(updatedVideos));

    toast({
      title: "Demo video deleted!",
      description: "The demo video has been removed."
    });
  };

  const handlePreview = (video) => {
    setPreviewVideo(video);
    setShowPreview(true);
  };

  return (
    <div className="space-y-6">
      {/* Add New Demo Video */}
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">Add Demo Video</CardTitle>
          <CardDescription>Add promotional demo videos for the homepage "Watch Demo" button</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Video Title</label>
            <input
              type="text"
              value={newVideoTitle}
              onChange={(e) => setNewVideoTitle(e.target.value)}
              placeholder="Enter demo video title..."
              className="w-full border border-gray-300 rounded-xl px-3 py-2"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">Demo Video Embed Code</label>
              {newVideoEmbedCode && validateIframeEmbed(newVideoEmbedCode) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPreviewVideo({ title: newVideoTitle || 'Preview', embedCode: newVideoEmbedCode });
                    setShowPreview(true);
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white border-blue-600 rounded-lg"
                >
                  <Eye className="w-4 h-4 mr-2" />
                  Preview
                </Button>
              )}
            </div>
            <Textarea
              value={newVideoEmbedCode}
              onChange={(e) => setNewVideoEmbedCode(e.target.value)}
              placeholder="Paste demo video iframe embed code here..."
              rows={6}
              className="rounded-xl"
            />
            <p className="text-sm text-gray-500 mt-2">
              Example: &lt;iframe src="https://player.vdocipher.com/..." style="border:0;height:360px;width:640px;max-width:100%" allowFullScreen="true"&gt;&lt;/iframe&gt;
            </p>
          </div>

          <Button
            onClick={handleAddDemoVideo}
            className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Demo Video
          </Button>
        </CardContent>
      </Card>

      {/* Existing Demo Videos */}
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-lg font-bold text-gray-900">Demo Videos</CardTitle>
          <CardDescription>Manage homepage demo videos</CardDescription>
        </CardHeader>
        <CardContent>
          {demoVideos.length === 0 ? (
            <div className="text-center py-8">
              <Video className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No demo videos added yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {demoVideos.map((video) => (
                <div key={video.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-xl">
                  <div className="flex-1">
                    <h4 className="font-medium text-gray-900">{video.title}</h4>
                    <p className="text-sm text-gray-600">Added: {new Date(video.createdAt).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handlePreview(video)}
                      className="rounded-lg"
                    >
                      <Eye className="w-4 h-4 mr-1" />
                      Preview
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDeleteVideo(video.id)}
                      className="rounded-lg text-red-600 border-red-200 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preview Modal */}
      {showPreview && previewVideo && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold">Demo Video Preview - {previewVideo.title}</h3>
              <Button
                variant="outline"
                onClick={() => setShowPreview(false)}
                className="rounded-lg"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div 
              className="w-full"
              dangerouslySetInnerHTML={{ __html: previewVideo.embedCode }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default DemoManager;
