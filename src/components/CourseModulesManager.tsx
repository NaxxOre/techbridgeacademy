
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Video, FileText, BookOpen, Award, Lock, Unlock, Edit, Trash2 } from 'lucide-react';
import { useCourseContext } from '@/contexts/CourseContext';

const CourseModulesManager = () => {
  const { toast } = useToast();
  const { courses } = useCourseContext();
  const [selectedCourseId, setSelectedCourseId] = useState('');

  const selectedCourse = courses.find(course => course.id === selectedCourseId);

  const getModuleIcon = (type: string) => {
    switch (type) {
      case 'video':
        return <Video className="w-4 h-4 text-blue-500" />;
      case 'document':
      case 'file':
        return <FileText className="w-4 h-4 text-red-500" />;
      case 'quiz':
        return <BookOpen className="w-4 h-4 text-green-500" />;
      case 'assignment':
        return <Award className="w-4 h-4 text-purple-500" />;
      default:
        return <FileText className="w-4 h-4 text-gray-500" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'video':
        return 'bg-blue-100 text-blue-800';
      case 'document':
      case 'file':
        return 'bg-red-100 text-red-800';
      case 'quiz':
        return 'bg-green-100 text-green-800';
      case 'assignment':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  // Flatten all content from all modules
  const getAllContent = () => {
    if (!selectedCourse || !selectedCourse.modules) return [];
    
    const allContent: any[] = [];
    
    selectedCourse.modules.forEach((module, moduleIndex) => {
      // Add videos
      module.videos?.forEach((video, videoIndex) => {
        allContent.push({
          id: `video-${moduleIndex}-${videoIndex}`,
          title: video.title,
          type: 'video',
          module: module.name,
          duration: `${video.duration}m`,
          description: video.description
        });
      });
      
      // Add files
      module.files?.forEach((file, fileIndex) => {
        allContent.push({
          id: `file-${moduleIndex}-${fileIndex}`,
          title: file.title,
          type: 'file',
          module: module.name,
          duration: '10m',
          description: file.description
        });
      });
      
      // Add assignments
      module.assignments?.forEach((assignment, assignmentIndex) => {
        allContent.push({
          id: `assignment-${moduleIndex}-${assignmentIndex}`,
          title: assignment.title,
          type: 'assignment',
          module: module.name,
          duration: '2h',
          description: assignment.description
        });
      });
    });
    
    return allContent;
  };

  const allContent = getAllContent();

  return (
    <div className="space-y-6">
      {/* Course Selection */}
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">Course Modules Manager</CardTitle>
          <CardDescription>View and manage course modules, videos, files, and assignments</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Course
              </label>
              <Select value={selectedCourseId} onValueChange={setSelectedCourseId}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Choose a course" />
                </SelectTrigger>
                <SelectContent>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button
                disabled={!selectedCourseId}
                className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
                onClick={() => {
                  toast({
                    title: "Add Module",
                    description: "Module creation functionality will be available in the course creator."
                  });
                }}
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Content
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Course Modules Display */}
      {selectedCourse && (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-gray-900">
              {selectedCourse.title} - Course Content
            </CardTitle>
            <CardDescription>
              {selectedCourse.modules?.length || 0} modules • {allContent.length} total items
            </CardDescription>
          </CardHeader>
          <CardContent>
            {selectedCourse.modules && selectedCourse.modules.length > 0 ? (
              <div className="space-y-6">
                {selectedCourse.modules.map((module, moduleIndex) => (
                  <div key={module.id} className="border border-gray-200 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          Module {moduleIndex + 1}: {module.name}
                        </h3>
                        <p className="text-sm text-gray-600">
                          {(module.videos?.length || 0) + (module.files?.length || 0) + (module.assignments?.length || 0)} items • {module.totalDuration || 0}m duration
                        </p>
                      </div>
                      <Badge className="bg-blue-100 text-blue-800 rounded-lg">
                        Active
                      </Badge>
                    </div>
                    
                    <div className="space-y-3">
                      {/* Videos */}
                      {module.videos?.map((video, videoIndex) => (
                        <div key={`video-${videoIndex}`} className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                          <div className="flex items-center space-x-3">
                            <Video className="w-4 h-4 text-blue-500" />
                            <div>
                              <h4 className="font-medium text-gray-900">{video.title}</h4>
                              <p className="text-sm text-gray-600">{video.description}</p>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Badge className="bg-blue-100 text-blue-800 text-xs rounded-lg">
                              Video • {video.duration}m
                            </Badge>
                            <Button size="sm" variant="outline" className="rounded-lg">
                              <Edit className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                      
                      {/* Files */}
                      {module.files?.map((file, fileIndex) => (
                        <div key={`file-${fileIndex}`} className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                          <div className="flex items-center space-x-3">
                            <FileText className="w-4 h-4 text-red-500" />
                            <div>
                              <h4 className="font-medium text-gray-900">{file.title}</h4>
                              <p className="text-sm text-gray-600">{file.description}</p>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Badge className="bg-red-100 text-red-800 text-xs rounded-lg">
                              File
                            </Badge>
                            <Button size="sm" variant="outline" className="rounded-lg">
                              <Edit className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                      
                      {/* Assignments */}
                      {module.assignments?.map((assignment, assignmentIndex) => (
                        <div key={`assignment-${assignmentIndex}`} className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                          <div className="flex items-center space-x-3">
                            <Award className="w-4 h-4 text-purple-500" />
                            <div>
                              <h4 className="font-medium text-gray-900">{assignment.title}</h4>
                              <p className="text-sm text-gray-600">{assignment.description}</p>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Badge className="bg-purple-100 text-purple-800 text-xs rounded-lg">
                              Assignment
                            </Badge>
                            <Button size="sm" variant="outline" className="rounded-lg">
                              <Edit className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No modules found for this course.</p>
                <p className="text-sm text-gray-400 mt-2">Modules need to be created in the course creation wizard.</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default CourseModulesManager;
