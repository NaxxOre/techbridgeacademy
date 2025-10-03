import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Lock, Unlock, BookOpen, Video, FileText, FileCheck } from 'lucide-react';
import { useCourseContext } from '@/contexts/CourseContext';

const BatchModuleManager = () => {
  const { toast } = useToast();
  const { courses, updateCourse } = useCourseContext();
  const [selectedCourseId, setSelectedCourseId] = useState('');

  const selectedCourse = courses.find(course => course.id === selectedCourseId);

  const toggleContentAccess = (moduleId: string, contentType: 'videos' | 'files' | 'assignments', contentId: string) => {
    if (!selectedCourse) return;

    const updatedModules = selectedCourse.modules.map(module => {
      if (module.id === moduleId) {
        const updatedModule = { ...module };
        
        if (contentType === 'videos') {
          updatedModule.videos = module.videos.map(video => 
            video.id === contentId 
              ? { ...video, isLocked: !video.isLocked }
              : video
          );
        } else if (contentType === 'files') {
          updatedModule.files = module.files.map(file => 
            file.id === contentId 
              ? { ...file, isLocked: !file.isLocked }
              : file
          );
        } else if (contentType === 'assignments') {
          updatedModule.assignments = module.assignments.map(assignment => 
            assignment.id === contentId 
              ? { ...assignment, isLocked: !assignment.isLocked }
              : assignment
          );
        }
        
        return updatedModule;
      }
      return module;
    });

    updateCourse(selectedCourse.id, { modules: updatedModules });
    
    toast({
      title: "Content access updated",
      description: `Content access has been updated for ${selectedCourse.title}.`
    });
  };

  const getContentIcon = (type: string) => {
    switch (type) {
      case 'video':
        return <Video className="w-4 h-4" />;
      case 'file':
        return <FileText className="w-4 h-4" />;
      case 'assignment':
        return <FileCheck className="w-4 h-4" />;
      default:
        return <BookOpen className="w-4 h-4" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'video':
        return 'bg-blue-100 text-blue-800';
      case 'file':
        return 'bg-red-100 text-red-800';
      case 'assignment':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      {/* Course Selection */}
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">Manage Course Content Access</CardTitle>
          <CardDescription>Control module content access for courses</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Course
              </label>
              <Select value={selectedCourseId} onValueChange={setSelectedCourseId}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Choose a course to manage" />
                </SelectTrigger>
                <SelectContent>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.title} ({course.modules.length} modules)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {selectedCourse && (
              <div className="flex items-center space-x-2 pt-6">
                <BookOpen className="w-4 h-4 text-blue-500" />
                <span className="text-sm text-gray-600">
                  Managing content for: <strong>{selectedCourse.title}</strong>
                </span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Course Content Access Control */}
      {selectedCourse && (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-gray-900">Module Content Control</CardTitle>
            <CardDescription>Lock or unlock videos, files, and assignments in each module</CardDescription>
          </CardHeader>
          <CardContent>
            {selectedCourse.modules.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No modules available in this course
              </div>
            ) : (
              <div className="space-y-6">
                {selectedCourse.modules.map((module) => (
                  <div key={module.id} className="border border-gray-200 rounded-xl p-4">
                    <h3 className="font-semibold text-gray-900 mb-4 flex items-center">
                      <BookOpen className="w-5 h-5 mr-2 text-blue-500" />
                      {module.name}
                    </h3>
                    
                    <div className="space-y-4">
                      {/* Videos */}
                      {module.videos.length > 0 && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-2">Videos</h4>
                          <div className="space-y-2">
                            {module.videos.map((video) => (
                              <div key={video.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                <div className="flex items-center space-x-2">
                                  {getContentIcon('video')}
                                  <span className="text-sm font-medium">{video.title}</span>
                                  <Badge className={`text-xs rounded-lg ${getTypeColor('video')}`}>
                                    Video
                                  </Badge>
                                  {video.isLocked && (
                                    <Lock className="w-4 h-4 text-red-500" />
                                  )}
                                </div>
                                <Button
                                  size="sm"
                                  variant={video.isLocked ? "outline" : "default"}
                                  onClick={() => toggleContentAccess(module.id, 'videos', video.id)}
                                  className={`rounded-lg ${
                                    !video.isLocked
                                      ? 'bg-green-600 hover:bg-green-700 text-white'
                                      : 'border-red-200 text-red-700 hover:bg-red-50'
                                  }`}
                                >
                                  {!video.isLocked ? (
                                    <>
                                      <Unlock className="w-3 h-3 mr-1" />
                                      Unlocked
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="w-3 h-3 mr-1" />
                                      Locked
                                    </>
                                  )}
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Files */}
                      {module.files.length > 0 && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-2">Files</h4>
                          <div className="space-y-2">
                            {module.files.map((file) => (
                              <div key={file.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                <div className="flex items-center space-x-2">
                                  {getContentIcon('file')}
                                  <span className="text-sm font-medium">{file.title}</span>
                                  <Badge className={`text-xs rounded-lg ${getTypeColor('file')}`}>
                                    File
                                  </Badge>
                                  {file.isLocked && (
                                    <Lock className="w-4 h-4 text-red-500" />
                                  )}
                                </div>
                                <Button
                                  size="sm"
                                  variant={file.isLocked ? "outline" : "default"}
                                  onClick={() => toggleContentAccess(module.id, 'files', file.id)}
                                  className={`rounded-lg ${
                                    !file.isLocked
                                      ? 'bg-green-600 hover:bg-green-700 text-white'
                                      : 'border-red-200 text-red-700 hover:bg-red-50'
                                  }`}
                                >
                                  {!file.isLocked ? (
                                    <>
                                      <Unlock className="w-3 h-3 mr-1" />
                                      Unlocked
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="w-3 h-3 mr-1" />
                                      Locked
                                    </>
                                  )}
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Assignments */}
                      {module.assignments.length > 0 && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-2">Assignments</h4>
                          <div className="space-y-2">
                            {module.assignments.map((assignment) => (
                              <div key={assignment.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                <div className="flex items-center space-x-2">
                                  {getContentIcon('assignment')}
                                  <span className="text-sm font-medium">{assignment.title}</span>
                                  <Badge className={`text-xs rounded-lg ${getTypeColor('assignment')}`}>
                                    Assignment
                                  </Badge>
                                  {assignment.isLocked && (
                                    <Lock className="w-4 h-4 text-red-500" />
                                  )}
                                </div>
                                <Button
                                  size="sm"
                                  variant={assignment.isLocked ? "outline" : "default"}
                                  onClick={() => toggleContentAccess(module.id, 'assignments', assignment.id)}
                                  className={`rounded-lg ${
                                    !assignment.isLocked
                                      ? 'bg-green-600 hover:bg-green-700 text-white'
                                      : 'border-red-200 text-red-700 hover:bg-red-50'
                                  }`}
                                >
                                  {!assignment.isLocked ? (
                                    <>
                                      <Unlock className="w-3 h-3 mr-1" />
                                      Unlocked
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="w-3 h-3 mr-1" />
                                      Locked
                                    </>
                                  )}
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {module.videos.length === 0 && module.files.length === 0 && module.assignments.length === 0 && (
                        <p className="text-sm text-gray-500 text-center py-4">No content available in this module</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default BatchModuleManager;
