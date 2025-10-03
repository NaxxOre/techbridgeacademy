
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Plus, Video, FileText, Award, Edit, Trash2, Upload, X, BookOpen, ChevronUp, ChevronDown } from 'lucide-react';
import { useCourseContext, Course } from '@/contexts/CourseContext';

interface EnhancedModuleManagerProps {
  selectedCourse: Course;
}

const EnhancedModuleManager = ({ selectedCourse }: EnhancedModuleManagerProps) => {
  const { toast } = useToast();
  const { updateCourse } = useCourseContext();
  const [showAddContentDialog, setShowAddContentDialog] = useState(false);
  const [selectedModuleId, setSelectedModuleId] = useState<string>('');
  const [newContent, setNewContent] = useState({
    title: '',
    description: '',
    type: 'video',
    file: null as File | null,
    duration: 0
  });

  const handleAddContent = () => {
    if (!selectedModuleId || !newContent.title.trim()) {
      toast({
        title: "Validation Error",
        description: "Please select a module and enter a title.",
        variant: "destructive"
      });
      return;
    }

    // Check if file is ZIP and type is file
    if (newContent.type === 'file' && newContent.file && !newContent.file.name.toLowerCase().endsWith('.zip')) {
      toast({
        title: "File Type Error",
        description: "Only ZIP files are allowed for file uploads.",
        variant: "destructive"
      });
      return;
    }

    const updatedModules = selectedCourse.modules.map(module => {
      if (module.id === selectedModuleId) {
        const newItem = {
          id: crypto.randomUUID(),
          title: newContent.title,
          description: newContent.description,
          file: newContent.file,
          duration: newContent.duration || 10
        };

        const updatedModule = { ...module };
        
        if (newContent.type === 'video') {
          updatedModule.videos = [...(module.videos || []), newItem];
        } else if (newContent.type === 'file') {
          updatedModule.files = [...(module.files || []), newItem];
        } else if (newContent.type === 'assignment') {
          updatedModule.assignments = [...(module.assignments || []), {
            ...newItem,
            uploadField: newContent.description || 'Upload your assignment here (ZIP files supported)'
          }];
        } else if (newContent.type === 'quiz') {
          updatedModule.quizzes = [...(module.quizzes || []), {
            ...newItem,
            questions: [],
            passingScore: 70
          }];
        }

        // Recalculate total duration
        const totalVideoDuration = updatedModule.videos?.reduce((sum, video) => sum + (video.duration || 0), 0) || 0;
        updatedModule.totalDuration = totalVideoDuration;

        return updatedModule;
      }
      return module;
    });

    updateCourse(selectedCourse.id, { 
      modules: updatedModules,
      totalDuration: updatedModules.reduce((sum, module) => sum + (module.totalDuration || 0), 0)
    });
    
    // Reset form
    setNewContent({
      title: '',
      description: '',
      type: 'video',
      file: null,
      duration: 0
    });
    setSelectedModuleId('');
    setShowAddContentDialog(false);
    
    toast({
      title: "Content Added",
      description: `New ${newContent.type} has been added to the module successfully.`
    });
  };

  const handleDeleteContent = (moduleId: string, contentType: string, contentId: string) => {
    const updatedModules = selectedCourse.modules.map(module => {
      if (module.id === moduleId) {
        const updatedModule = { ...module };
        
        if (contentType === 'video') {
          updatedModule.videos = (module.videos || []).filter(item => item.id !== contentId);
        } else if (contentType === 'file') {
          updatedModule.files = (module.files || []).filter(item => item.id !== contentId);
        } else if (contentType === 'assignment') {
          updatedModule.assignments = (module.assignments || []).filter(item => item.id !== contentId);
        } else if (contentType === 'quiz') {
          updatedModule.quizzes = (module.quizzes || []).filter(item => item.id !== contentId);
        }

        // Recalculate total duration
        const totalVideoDuration = updatedModule.videos?.reduce((sum, video) => sum + (video.duration || 0), 0) || 0;
        updatedModule.totalDuration = totalVideoDuration;

        return updatedModule;
      }
      return module;
    });

    updateCourse(selectedCourse.id, { 
      modules: updatedModules,
      totalDuration: updatedModules.reduce((sum, module) => sum + (module.totalDuration || 0), 0)
    });
    
    toast({
      title: "Content Deleted",
      description: "Content has been removed from the module successfully."
    });
  };

  const moveContentUp = (moduleId: string, contentType: string, contentId: string) => {
    const updatedModules = selectedCourse.modules.map(module => {
      if (module.id === moduleId) {
        const updatedModule = { ...module };
        
        if (contentType === 'video') {
          const videos = [...(module.videos || [])];
          const index = videos.findIndex(item => item.id === contentId);
          if (index > 0) {
            [videos[index], videos[index - 1]] = [videos[index - 1], videos[index]];
            updatedModule.videos = videos;
          }
        } else if (contentType === 'file') {
          const files = [...(module.files || [])];
          const index = files.findIndex(item => item.id === contentId);
          if (index > 0) {
            [files[index], files[index - 1]] = [files[index - 1], files[index]];
            updatedModule.files = files;
          }
        } else if (contentType === 'assignment') {
          const assignments = [...(module.assignments || [])];
          const index = assignments.findIndex(item => item.id === contentId);
          if (index > 0) {
            [assignments[index], assignments[index - 1]] = [assignments[index - 1], assignments[index]];
            updatedModule.assignments = assignments;
          }
        } else if (contentType === 'quiz') {
          const quizzes = [...(module.quizzes || [])];
          const index = quizzes.findIndex(item => item.id === contentId);
          if (index > 0) {
            [quizzes[index], quizzes[index - 1]] = [quizzes[index - 1], quizzes[index]];
            updatedModule.quizzes = quizzes;
          }
        }

        return updatedModule;
      }
      return module;
    });

    updateCourse(selectedCourse.id, { modules: updatedModules });
    
    toast({
      title: "Content Moved",
      description: "Content has been moved up successfully."
    });
  };

  const moveContentDown = (moduleId: string, contentType: string, contentId: string) => {
    const updatedModules = selectedCourse.modules.map(module => {
      if (module.id === moduleId) {
        const updatedModule = { ...module };
        
        if (contentType === 'video') {
          const videos = [...(module.videos || [])];
          const index = videos.findIndex(item => item.id === contentId);
          if (index < videos.length - 1) {
            [videos[index], videos[index + 1]] = [videos[index + 1], videos[index]];
            updatedModule.videos = videos;
          }
        } else if (contentType === 'file') {
          const files = [...(module.files || [])];
          const index = files.findIndex(item => item.id === contentId);
          if (index < files.length - 1) {
            [files[index], files[index + 1]] = [files[index + 1], files[index]];
            updatedModule.files = files;
          }
        } else if (contentType === 'assignment') {
          const assignments = [...(module.assignments || [])];
          const index = assignments.findIndex(item => item.id === contentId);
          if (index < assignments.length - 1) {
            [assignments[index], assignments[index + 1]] = [assignments[index + 1], assignments[index]];
            updatedModule.assignments = assignments;
          }
        } else if (contentType === 'quiz') {
          const quizzes = [...(module.quizzes || [])];
          const index = quizzes.findIndex(item => item.id === contentId);
          if (index < quizzes.length - 1) {
            [quizzes[index], quizzes[index + 1]] = [quizzes[index + 1], quizzes[index]];
            updatedModule.quizzes = quizzes;
          }
        }

        return updatedModule;
      }
      return module;
    });

    updateCourse(selectedCourse.id, { modules: updatedModules });
    
    toast({
      title: "Content Moved",
      description: "Content has been moved down successfully."
    });
  };

  // Get all content items in order for a module
  const getAllContentItems = (module: any) => {
    const allItems: any[] = [];
    
    // Add videos
    (module.videos || []).forEach((video: any, index: number) => {
      allItems.push({
        ...video,
        contentType: 'video',
        originalIndex: index,
        displayOrder: allItems.length
      });
    });
    
    // Add files
    (module.files || []).forEach((file: any, index: number) => {
      allItems.push({
        ...file,
        contentType: 'file',
        originalIndex: index,
        displayOrder: allItems.length
      });
    });
    
    // Add assignments
    (module.assignments || []).forEach((assignment: any, index: number) => {
      allItems.push({
        ...assignment,
        contentType: 'assignment',
        originalIndex: index,
        displayOrder: allItems.length
      });
    });
    
    // Add quizzes
    (module.quizzes || []).forEach((quiz: any, index: number) => {
      allItems.push({
        ...quiz,
        contentType: 'quiz',
        originalIndex: index,
        displayOrder: allItems.length
      });
    });
    
    return allItems;
  };

  const getContentIcon = (contentType: string) => {
    switch (contentType) {
      case 'video':
        return <Video className="w-4 h-4 mr-2 text-blue-500" />;
      case 'file':
        return <FileText className="w-4 h-4 mr-2 text-red-500" />;
      case 'assignment':
        return <Award className="w-4 h-4 mr-2 text-purple-500" />;
      case 'quiz':
        return <BookOpen className="w-4 h-4 mr-2 text-green-500" />;
      default:
        return <FileText className="w-4 h-4 mr-2 text-gray-500" />;
    }
  };

  const getContentBgColor = (contentType: string) => {
    switch (contentType) {
      case 'video':
        return 'bg-blue-50 border-blue-200';
      case 'file':
        return 'bg-red-50 border-red-200';
      case 'assignment':
        return 'bg-purple-50 border-purple-200';
      case 'quiz':
        return 'bg-green-50 border-green-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-gray-900">
            {selectedCourse.title} - Module Management
          </h3>
          <p className="text-sm text-gray-600">
            {selectedCourse.modules?.length || 0} modules • Use arrow buttons to reorder content
          </p>
        </div>
        
        <Dialog open={showAddContentDialog} onOpenChange={setShowAddContentDialog}>
          <DialogTrigger asChild>
            <Button className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl">
              <Plus className="w-4 h-4 mr-2" />
              Add Content
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Add New Content</DialogTitle>
              <DialogDescription>Add a new video, file, assignment, or quiz to a module</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Module</label>
                <Select value={selectedModuleId} onValueChange={setSelectedModuleId}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="Select module" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedCourse.modules?.map((module) => (
                      <SelectItem key={module.id} value={module.id}>
                        {module.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Content Type</label>
                <Select value={newContent.type} onValueChange={(value) => setNewContent(prev => ({ ...prev, type: value }))}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="video">Video</SelectItem>
                    <SelectItem value="file">File/Document (ZIP only)</SelectItem>
                    <SelectItem value="assignment">Assignment</SelectItem>
                    <SelectItem value="quiz">Quiz</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Title</label>
                <Input
                  value={newContent.title}
                  onChange={(e) => setNewContent(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Enter content title"
                  className="rounded-xl"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                <Textarea
                  value={newContent.description}
                  onChange={(e) => setNewContent(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Enter description"
                  rows={3}
                  className="rounded-xl"
                />
              </div>

              {newContent.type === 'file' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Upload ZIP File</label>
                  <input
                    type="file"
                    accept=".zip"
                    onChange={(e) => setNewContent(prev => ({ ...prev, file: e.target.files?.[0] || null }))}
                    className="w-full p-2 border border-gray-300 rounded-xl"
                  />
                  <p className="text-xs text-gray-500 mt-1">Only ZIP files are allowed</p>
                </div>
              )}
              
              {newContent.type === 'video' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Duration (minutes)</label>
                  <Input
                    type="number"
                    value={newContent.duration}
                    onChange={(e) => setNewContent(prev => ({ ...prev, duration: parseInt(e.target.value) || 0 }))}
                    placeholder="15"
                    min="1"
                    className="rounded-xl"
                  />
                </div>
              )}
              
              <div className="flex justify-end space-x-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowAddContentDialog(false);
                    setNewContent({
                      title: '',
                      description: '',
                      type: 'video',
                      file: null,
                      duration: 0
                    });
                    setSelectedModuleId('');
                  }}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleAddContent}
                  className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
                >
                  Add Content
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {selectedCourse.modules && selectedCourse.modules.length > 0 ? (
        <div className="space-y-6">
          {selectedCourse.modules.map((module, moduleIndex) => {
            const allContentItems = getAllContentItems(module);
            
            return (
              <Card key={module.id} className="border-0 shadow-lg rounded-2xl">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg font-semibold text-gray-900">
                        Module {moduleIndex + 1}: {module.name}
                      </CardTitle>
                      <p className="text-sm text-gray-600 mt-1">
                        {allContentItems.length} items • {module.totalDuration || 0}m duration
                      </p>
                    </div>
                    <Badge className={`rounded-lg ${module.isLocked ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'}`}>
                      {module.isLocked ? 'Locked' : 'Active'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {allContentItems.length > 0 ? (
                    <div className="space-y-2">
                      {allContentItems.map((item, index) => (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between p-3 rounded-lg border transition-all hover:shadow-md ${getContentBgColor(item.contentType)}`}
                        >
                          <div className="flex items-center space-x-3 flex-1">
                            {getContentIcon(item.contentType)}
                            <div className="flex-1">
                              <h5 className="font-medium text-gray-900">{item.title}</h5>
                              <p className="text-sm text-gray-600">{item.description}</p>
                              {item.duration && (
                                <p className="text-xs text-blue-600">Duration: {item.duration}m</p>
                              )}
                              {item.contentType === 'file' && item.file && (
                                <p className="text-xs text-green-600">File: {item.file.name}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            {item.duration && (
                              <Badge className="bg-blue-100 text-blue-800 text-xs rounded-lg">
                                {item.duration}m
                              </Badge>
                            )}
                            <div className="flex flex-col space-y-1">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="rounded-lg h-6 w-6 p-0"
                                onClick={() => moveContentUp(module.id, item.contentType, item.id)}
                                disabled={index === 0}
                              >
                                <ChevronUp className="w-3 h-3" />
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="rounded-lg h-6 w-6 p-0"
                                onClick={() => moveContentDown(module.id, item.contentType, item.id)}
                                disabled={index === allContentItems.length - 1}
                              >
                                <ChevronDown className="w-3 h-3" />
                              </Button>
                            </div>
                            <Button 
                              size="sm" 
                              variant="outline" 
                              className="rounded-lg text-red-600 hover:text-red-700"
                              onClick={() => handleDeleteContent(module.id, item.contentType, item.id)}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <FileText className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                      <p className="text-sm">No content in this module yet</p>
                      <p className="text-xs text-gray-400">Use the "Add Content" button to start adding materials</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardContent className="text-center py-12">
            <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Modules Found</h3>
            <p className="text-gray-600">This course doesn't have any modules yet. Create modules using the course creator.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default EnhancedModuleManager;
