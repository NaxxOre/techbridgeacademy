import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/use-toast';
import { Upload, Video, FileText, Image, Lock, Unlock, Edit, Trash2, X } from 'lucide-react';
import { UploadedFile, UploadData } from '@/types/upload';

const AdminUploadManager = () => {
  const { toast } = useToast();
  const [selectedCourse, setSelectedCourse] = useState('');
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploadData, setUploadData] = useState<UploadData>({
    title: '',
    description: '',
    type: 'video',
    file: null,
    week: '1',
    isLocked: false
  });

  // Mock data
  const courses = [
    { id: 1, title: "Full Stack Web Development" },
    { id: 2, title: "Python for Data Science" },
    { id: 3, title: "Mobile App Development" }
  ];

  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([
    {
      id: 1,
      title: "Introduction to React",
      type: "video",
      filename: "react-intro.mp4",
      size: "125 MB",
      uploadDate: "2024-01-15",
      week: "Week 1",
      isLocked: false,
      views: 234,
      downloads: 0
    },
    {
      id: 2,
      title: "Course Syllabus",
      type: "document",
      filename: "syllabus.pdf",
      size: "2.5 MB",
      uploadDate: "2024-01-10",
      week: "Week 1",
      isLocked: false,
      views: 0,
      downloads: 89
    },
    {
      id: 3,
      title: "Advanced React Concepts",
      type: "video",
      filename: "advanced-react.mp4",
      size: "180 MB",
      uploadDate: "2024-01-20",
      week: "Week 2",
      isLocked: true,
      views: 0,
      downloads: 0
    }
  ]);

  const handleUpload = () => {
    console.log('Uploading:', uploadData);
    
    const newFile: UploadedFile = {
      id: uploadedFiles.length + 1,
      title: uploadData.title,
      type: uploadData.type,
      filename: uploadData.file?.name || 'unknown',
      size: uploadData.file ? `${(uploadData.file.size / (1024 * 1024)).toFixed(1)} MB` : '0 MB',
      uploadDate: new Date().toISOString().split('T')[0],
      week: `Week ${uploadData.week}`,
      isLocked: uploadData.isLocked,
      views: 0,
      downloads: 0
    };

    setUploadedFiles(prev => [...prev, newFile]);
    
    toast({
      title: "File uploaded successfully!",
      description: "The file has been added to the course content."
    });

    setUploadData({
      title: '',
      description: '',
      type: 'video',
      file: null,
      week: '1',
      isLocked: false
    });
    setShowUploadForm(false);
  };

  const toggleLock = (fileId: number) => {
    setUploadedFiles(prev => 
      prev.map(file => 
        file.id === fileId 
          ? { ...file, isLocked: !file.isLocked }
          : file
      )
    );
    
    toast({
      title: "Lock status updated",
      description: "The content lock status has been changed."
    });
  };

  const deleteFile = (fileId: number) => {
    setUploadedFiles(prev => prev.filter(file => file.id !== fileId));
    
    toast({
      title: "File deleted",
      description: "The file has been removed from the course."
    });
  };

  const getFileIcon = (type: string) => {
    switch (type) {
      case 'video':
        return <Video className="w-5 h-5 text-blue-500" />;
      case 'document':
        return <FileText className="w-5 h-5 text-red-500" />;
      case 'image':
        return <Image className="w-5 h-5 text-green-500" />;
      default:
        return <FileText className="w-5 h-5 text-gray-500" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'video':
        return 'bg-blue-100 text-blue-800';
      case 'document':
        return 'bg-red-100 text-red-800';
      case 'image':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      {/* Course Selection & Upload */}
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">File Upload Manager</CardTitle>
          <CardDescription>Upload and manage course videos, documents, and images</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Course
              </label>
              <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Choose a course to manage" />
                </SelectTrigger>
                <SelectContent>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id.toString()}>
                      {course.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button
                onClick={() => setShowUploadForm(!showUploadForm)}
                disabled={!selectedCourse}
                className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
              >
                <Upload className="w-4 h-4 mr-2" />
                Upload Files
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Upload Form */}
      {showUploadForm && (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-bold text-gray-900">Upload New File</CardTitle>
              <Button variant="outline" onClick={() => setShowUploadForm(false)} className="rounded-lg">
                <X className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Title
                </label>
                <Input
                  value={uploadData.title}
                  onChange={(e) => setUploadData(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Enter file title"
                  className="rounded-xl"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Content Type
                </label>
                <Select
                  value={uploadData.type}
                  onValueChange={(value: 'video' | 'document' | 'image') => setUploadData(prev => ({ ...prev, type: value }))}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="video">Video</SelectItem>
                    <SelectItem value="document">Document</SelectItem>
                    <SelectItem value="image">Image</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Week
                </label>
                <Select
                  value={uploadData.week}
                  onValueChange={(value) => setUploadData(prev => ({ ...prev, week: value }))}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Week 1</SelectItem>
                    <SelectItem value="2">Week 2</SelectItem>
                    <SelectItem value="3">Week 3</SelectItem>
                    <SelectItem value="4">Week 4</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  checked={uploadData.isLocked}
                  onCheckedChange={(checked) => setUploadData(prev => ({ ...prev, isLocked: checked }))}
                />
                <label className="text-sm font-medium text-gray-700">
                  Lock content (requires previous completion)
                </label>
              </div>
            </div>
            
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Upload File
              </label>
              <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center">
                <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <p className="text-sm text-gray-500 mb-2">
                  {uploadData.type === 'video' && 'Upload video files (MP4, MOV, AVI)'}
                  {uploadData.type === 'document' && 'Upload documents (PDF, DOC, PPT)'}
                  {uploadData.type === 'image' && 'Upload images (JPG, PNG, GIF)'}
                </p>
                <input
                  type="file"
                  className="hidden"
                  id="file-upload"
                  accept={uploadData.type === 'video' ? 'video/*' : uploadData.type === 'document' ? '.pdf,.doc,.docx,.ppt,.pptx' : 'image/*'}
                  onChange={(e) => setUploadData(prev => ({ ...prev, file: e.target.files?.[0] || null }))}
                />
                <label htmlFor="file-upload">
                  <Button type="button" variant="outline" className="rounded-lg cursor-pointer">
                    Choose File
                  </Button>
                </label>
                {uploadData.file && (
                  <p className="text-sm text-green-600 mt-2">
                    Selected: {uploadData.file.name}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description
              </label>
              <Textarea
                value={uploadData.description}
                onChange={(e) => setUploadData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Enter file description"
                rows={3}
                className="rounded-xl"
              />
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <Button
                variant="outline"
                onClick={() => setShowUploadForm(false)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                onClick={handleUpload}
                disabled={!uploadData.title || !uploadData.file}
                className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
              >
                Upload File
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* File Management */}
      {selectedCourse && (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-gray-900">Uploaded Files</CardTitle>
            <CardDescription>Manage uploaded course content and settings</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {uploadedFiles.map((file) => (
                <div key={file.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-xl">
                  <div className="flex items-center space-x-4 flex-1">
                    {getFileIcon(file.type)}
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <h4 className="font-medium text-gray-900">{file.title}</h4>
                        <Badge className={`text-xs rounded-lg ${getTypeColor(file.type)}`}>
                          {file.type}
                        </Badge>
                        {file.isLocked && (
                          <Lock className="w-4 h-4 text-orange-500" />
                        )}
                      </div>
                      <p className="text-sm text-gray-600">{file.filename} • {file.size}</p>
                      <div className="flex items-center space-x-4 text-xs text-gray-500 mt-1">
                        <span>{file.week}</span>
                        <span>Uploaded: {file.uploadDate}</span>
                        <span>{file.views} views</span>
                        <span>{file.downloads} downloads</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleLock(file.id)}
                      className="rounded-lg"
                    >
                      {file.isLocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    </Button>
                    <Button size="sm" variant="outline" className="rounded-lg">
                      <Edit className="w-3 h-3" />
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline" 
                      onClick={() => deleteFile(file.id)}
                      className="rounded-lg text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default AdminUploadManager;
