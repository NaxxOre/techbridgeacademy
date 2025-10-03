
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Edit, Image, Upload, BookOpen, List, Video } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useCourseContext, Course } from '@/contexts/CourseContext';
import EditCourseForm from './EditCourseForm';
import ModuleContentEditor from './ModuleContentEditor';

const EditCourseManager = () => {
  const { toast } = useToast();
  const { courses, updateCourse } = useCourseContext();
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [previewContent, setPreviewContent] = useState({
    thumbnail: null as File | null,
    thumbnailPreview: '',
    previewVideoEmbed: ''
  });

  console.log('Available courses for editing:', courses);

  const handleCourseUpdate = (updatedCourse: Course) => {
    updateCourse(updatedCourse.id, updatedCourse);
    setSelectedCourse(updatedCourse);
    
    toast({
      title: "Course Updated",
      description: "Course content has been updated successfully."
    });
  };

  const handleFileUpload = (field: 'thumbnail', file: File) => {
    if (field === 'thumbnail') {
      const reader = new FileReader();
      reader.onload = (e) => {
        const updatedPreview = e.target?.result as string;
        setPreviewContent(prev => ({ 
          ...prev, 
          thumbnail: file,
          thumbnailPreview: updatedPreview
        }));
        
        // Update the selected course with new thumbnail
        if (selectedCourse) {
          const updatedCourse = {
            ...selectedCourse,
            thumbnail: file,
            thumbnailPreview: updatedPreview
          };
          handleCourseUpdate(updatedCourse);
        }
      };
      reader.readAsDataURL(file);
      
      toast({
        title: "Thumbnail updated!",
        description: `${file.name} has been uploaded successfully.`
      });
    }
  };

  const handleScreenPalEmbedInput = (embedInput: string) => {
    // Extract ScreenPal ID from various input formats
    let screenpalId = '';
    
    if (embedInput.includes('data-id=')) {
      // Full embed code
      const match = embedInput.match(/data-id="([^"]+)"/);
      screenpalId = match ? match[1] : '';
    } else if (embedInput.includes('screenpal.com/player/')) {
      // URL format
      const match = embedInput.match(/screenpal\.com\/player\/([^?]+)/);
      screenpalId = match ? match[1] : '';
    } else if (embedInput.match(/^[a-zA-Z0-9_-]+$/)) {
      // Just the ID
      screenpalId = embedInput;
    }
    
    if (screenpalId) {
      const embedCode = `<div class="sp-embed-player" data-id="${screenpalId}"><script src="https://go.screenpal.com/player/appearance/${screenpalId}"></script><iframe width="100%" height="100%" style="border:0;" scrolling="no" src="https://go.screenpal.com/player/${screenpalId}?width=100%&height=100%&ff=1&title=0" allowfullscreen="true"></iframe></div>`;
      
      setPreviewContent(prev => ({ 
        ...prev, 
        previewVideoEmbed: embedCode
      }));
      
      // Update the selected course with new preview video
      if (selectedCourse) {
        const updatedCourse = {
          ...selectedCourse,
          previewVideoEmbedCode: embedCode
        };
        handleCourseUpdate(updatedCourse);
      }
      
      toast({
        title: "ScreenPal video updated!",
        description: `Video ${screenpalId} has been added as preview video.`
      });
    } else {
      toast({
        title: "Invalid ScreenPal input",
        description: "Please enter a valid ScreenPal ID, URL, or embed code.",
        variant: "destructive"
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Course Selection */}
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">Edit Courses</CardTitle>
          <CardDescription>Select a course to edit its details, content, and modules</CardDescription>
        </CardHeader>
        <CardContent>
          {courses.length === 0 ? (
            <div className="text-center py-8">
              <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No courses available to edit. Create a course first.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {courses.map((course) => (
                <div key={course.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-xl">
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-900">{course.title}</h4>
                    <p className="text-sm text-gray-600">{course.modules.length} modules • {course.totalDuration} min total</p>
                    <Badge 
                      className={`mt-2 ${
                        course.status === 'published' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-yellow-100 text-yellow-800'
                      } border-0 rounded-lg capitalize`}
                    >
                      {course.status}
                    </Badge>
                  </div>
                  <Button
                    onClick={() => setSelectedCourse(course)}
                    className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-lg"
                  >
                    <Edit className="w-4 h-4 mr-1" />
                    Edit Course
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Course Editing Interface */}
      {selectedCourse && (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader>
            <CardTitle className="text-xl font-bold text-gray-900">
              Editing: {selectedCourse.title}
            </CardTitle>
            <CardDescription>Manage all aspects of this course</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="modules" className="space-y-6">
              <TabsList className="grid w-full grid-cols-4 bg-white rounded-2xl p-1 shadow-sm">
                <TabsTrigger value="modules" className="rounded-xl">
                  <List className="w-4 h-4 mr-2" />
                  Modules & Content
                </TabsTrigger>
                <TabsTrigger value="details" className="rounded-xl">
                  <Edit className="w-4 h-4 mr-2" />
                  Course Details
                </TabsTrigger>
                <TabsTrigger value="preview" className="rounded-xl">
                  <Image className="w-4 h-4 mr-2" />
                  Preview Content
                </TabsTrigger>
                <TabsTrigger value="structure" className="rounded-xl">
                  <BookOpen className="w-4 h-4 mr-2" />
                  Structure
                </TabsTrigger>
              </TabsList>

              <TabsContent value="modules">
                <ModuleContentEditor 
                  course={selectedCourse} 
                  onUpdateCourse={handleCourseUpdate}
                />
              </TabsContent>

              <TabsContent value="details">
                <EditCourseForm 
                  course={selectedCourse} 
                  onClose={() => setSelectedCourse(null)}
                  onUpdate={handleCourseUpdate}
                />
              </TabsContent>

              <TabsContent value="preview">
                <Card className="border-0 shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-lg">Preview Content</CardTitle>
                    <CardDescription>Manage course thumbnail, preview video, and instructor details</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid md:grid-cols-2 gap-6">
                      <div>
                        <h4 className="font-medium mb-2">Course Thumbnail</h4>
                        <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center">
                          {selectedCourse.thumbnailPreview || previewContent.thumbnailPreview ? (
                            <div className="space-y-2">
                              <img 
                                src={previewContent.thumbnailPreview || selectedCourse.thumbnailPreview} 
                                alt="Thumbnail preview" 
                                className="w-full h-32 object-cover rounded-lg mx-auto"
                              />
                              <p className="text-sm text-green-600">
                                {previewContent.thumbnail?.name || 'Current thumbnail'}
                              </p>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                id="edit-thumbnail"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleFileUpload('thumbnail', file);
                                }}
                              />
                              <label htmlFor="edit-thumbnail">
                                <Button type="button" variant="outline" size="sm" className="rounded-lg cursor-pointer" asChild>
                                  <span>Change Thumbnail</span>
                                </Button>
                              </label>
                            </div>
                          ) : (
                            <>
                              <Image className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                              <p className="text-sm text-gray-500 mb-2">Upload new thumbnail</p>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                id="new-thumbnail"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleFileUpload('thumbnail', file);
                                }}
                              />
                              <label htmlFor="new-thumbnail">
                                <Button type="button" variant="outline" className="rounded-lg cursor-pointer" asChild>
                                  <span>Choose Image</span>
                                </Button>
                              </label>
                            </>
                          )}
                        </div>
                      </div>
                      <div>
                        <h4 className="font-medium mb-2">Preview Video (ScreenPal)</h4>
                        <div className="space-y-4">
                          {selectedCourse.previewVideoEmbedCode || previewContent.previewVideoEmbed ? (
                            <div className="space-y-2">
                              <div 
                                className="w-full h-48 rounded-lg overflow-hidden border"
                                dangerouslySetInnerHTML={{ 
                                  __html: previewContent.previewVideoEmbed || selectedCourse.previewVideoEmbedCode 
                                }}
                              />
                              <p className="text-sm text-green-600">ScreenPal video added successfully</p>
                              <Button 
                                type="button" 
                                variant="outline" 
                                size="sm" 
                                className="rounded-lg"
                                onClick={() => {
                                  setPreviewContent(prev => ({ ...prev, previewVideoEmbed: '' }));
                                  if (selectedCourse) {
                                    handleCourseUpdate({ ...selectedCourse, previewVideoEmbedCode: '' });
                                  }
                                }}
                              >
                                Remove Video
                              </Button>
                            </div>
                          ) : (
                            <div className="border-2 border-dashed border-gray-300 rounded-xl p-6">
                              <Video className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                              <p className="text-sm text-gray-500 mb-4">Add ScreenPal preview video</p>
                              <Input
                                placeholder="Enter ScreenPal ID, URL, or embed code"
                                className="rounded-xl mb-2"
                                onKeyPress={(e) => {
                                  if (e.key === 'Enter') {
                                    handleScreenPalEmbedInput(e.currentTarget.value);
                                    e.currentTarget.value = '';
                                  }
                                }}
                              />
                              <p className="text-xs text-gray-500">
                                Example: cTjbjin2YXv or full embed code
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="structure">
                <Card className="border-0 shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-lg">Course Structure</CardTitle>
                    <CardDescription>Edit overview, curriculum, and course structure</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div>
                        <h4 className="font-medium mb-2">Course Overview</h4>
                        <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">
                          {selectedCourse.overview || 'No overview provided'}
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium mb-2">What You'll Learn</h4>
                        <ul className="text-sm text-gray-600 space-y-1">
                          {selectedCourse.whatYouLearn.map((item, index) => (
                            <li key={index} className="flex items-start">
                              <span className="w-1.5 h-1.5 bg-green-500 rounded-full mt-2 mr-2 flex-shrink-0"></span>
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="font-medium mb-2">Requirements</h4>
                        <ul className="text-sm text-gray-600 space-y-1">
                          {selectedCourse.requirements.map((item, index) => (
                            <li key={index} className="flex items-start">
                              <span className="w-1.5 h-1.5 bg-blue-500 rounded-full mt-2 mr-2 flex-shrink-0"></span>
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default EditCourseManager;
