import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, Upload, Image, Video, Clock, BookOpen, FileText } from 'lucide-react';

const CourseCreationWizard = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(1);
  const [courseData, setCourseData] = useState({
    title: '',
    description: '',
    batch: '',
    period: '',
    duration: '', // New field for manual duration
    instructor: '',
    overview: '',
    thumbnail: null as File | null,
    thumbnailPreview: '',
    previewVideoEmbed: '',
    detectedModules: [] as Array<{
      id: number;
      title: string;
      lessons: number;
      duration: string;
      videos: Array<{ title: string; duration: string; embedCode: string }>;
    }>
  });

  const steps = [
    { id: 1, title: 'Course Details', description: 'Basic course information' },
    { id: 2, title: 'Course Media', description: 'Thumbnail and preview video' },
    { id: 3, title: 'Course Content', description: 'Instructor, overview, curriculum' },
    { id: 4, title: 'Module Creation', description: 'Auto-detect and manage modules' },
    { id: 5, title: 'Review & Publish', description: 'Final review and publish' }
  ];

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
      
      setCourseData(prev => ({ 
        ...prev, 
        previewVideoEmbed: embedCode
      }));
      
      toast({
        title: "ScreenPal video added!",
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

  const handleFileUpload = (field: 'thumbnail' | 'previewVideo', file: File) => {
    if (field === 'thumbnail') {
      const reader = new FileReader();
      reader.onload = (e) => {
        setCourseData(prev => ({ 
          ...prev, 
          thumbnail: file,
          thumbnailPreview: e.target?.result as string
        }));
      };
      reader.readAsDataURL(file);
      
      toast({
        title: "Thumbnail uploaded!",
        description: `${file.name} has been uploaded successfully.`
      });
    }
  };

  const handleCreateCourse = () => {
    // Simulate course creation
    const courseId = Math.floor(Math.random() * 1000) + 1;
    
    toast({
      title: "Course created successfully!",
      description: `${courseData.title} has been created with ${courseData.detectedModules.length} modules.`
    });

    // Navigate to the course learning page
    navigate(`/course/${courseId}`);
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Course Title</label>
              <Input
                value={courseData.title}
                onChange={(e) => setCourseData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Enter course title"
                className="rounded-xl"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
              <Textarea
                value={courseData.description}
                onChange={(e) => setCourseData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Enter course description"
                rows={4}
                className="rounded-xl"
              />
            </div>
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Batch</label>
                <Select value={courseData.batch} onValueChange={(value) => setCourseData(prev => ({ ...prev, batch: value }))}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="Select batch" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="batch-2024-1">Batch 2024-1</SelectItem>
                    <SelectItem value="batch-2024-2">Batch 2024-2</SelectItem>
                    <SelectItem value="batch-2024-3">Batch 2024-3</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Period</label>
                <Select value={courseData.period} onValueChange={(value) => setCourseData(prev => ({ ...prev, period: value }))}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="Select period" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="6-weeks">6 Weeks</SelectItem>
                    <SelectItem value="8-weeks">8 Weeks</SelectItem>
                    <SelectItem value="12-weeks">12 Weeks</SelectItem>
                    <SelectItem value="16-weeks">16 Weeks</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Total Duration</label>
                <Input
                  value={courseData.duration}
                  onChange={(e) => setCourseData(prev => ({ ...prev, duration: e.target.value }))}
                  placeholder="e.g., 20 hours, 5 weeks"
                  className="rounded-xl"
                />
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Course Thumbnail</label>
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center">
                  {courseData.thumbnailPreview ? (
                    <div className="space-y-2">
                      <img 
                        src={courseData.thumbnailPreview} 
                        alt="Thumbnail preview" 
                        className="w-full h-32 object-cover rounded-lg mx-auto"
                      />
                      <p className="text-sm text-green-600">{courseData.thumbnail?.name}</p>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        id="course-thumbnail"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload('thumbnail', file);
                        }}
                      />
                      <label htmlFor="course-thumbnail">
                        <Button type="button" variant="outline" size="sm" className="rounded-lg cursor-pointer" asChild>
                          <span>Change Thumbnail</span>
                        </Button>
                      </label>
                    </div>
                  ) : (
                    <>
                      <Image className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-sm text-gray-500 mb-2">Upload course thumbnail</p>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        id="course-thumbnail"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload('thumbnail', file);
                        }}
                      />
                      <label htmlFor="course-thumbnail">
                        <Button type="button" variant="outline" className="rounded-lg cursor-pointer" asChild>
                          <span>Choose Image</span>
                        </Button>
                      </label>
                    </>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Preview Video (ScreenPal)</label>
                <div className="space-y-4">
                  {courseData.previewVideoEmbed ? (
                    <div className="space-y-2">
                      <div 
                        className="w-full h-48 rounded-lg overflow-hidden"
                        dangerouslySetInnerHTML={{ __html: courseData.previewVideoEmbed }}
                      />
                      <p className="text-sm text-green-600">ScreenPal video added successfully</p>
                      <Button 
                        type="button" 
                        variant="outline" 
                        size="sm" 
                        className="rounded-lg"
                        onClick={() => setCourseData(prev => ({ ...prev, previewVideoEmbed: '' }))}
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
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Instructor</label>
              <Input
                value={courseData.instructor}
                onChange={(e) => setCourseData(prev => ({ ...prev, instructor: e.target.value }))}
                placeholder="Enter instructor name"
                className="rounded-xl"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Course Overview</label>
              <Textarea
                value={courseData.overview}
                onChange={(e) => setCourseData(prev => ({ ...prev, overview: e.target.value }))}
                placeholder="Enter course overview and what students will learn"
                rows={6}
                className="rounded-xl"
              />
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <div className="text-center">
              <Video className="w-12 h-12 text-blue-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">ScreenPal Integration</h3>
              <p className="text-gray-600 mb-4">
                This course creation wizard now supports ScreenPal embeds. 
                You can add ScreenPal videos when creating modules in the detailed course management.
              </p>
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <h4 className="font-medium text-blue-900 mb-2">How to add ScreenPal videos:</h4>
                <ol className="text-sm text-blue-800 text-left space-y-1">
                  <li>1. Create your course first</li>
                  <li>2. Go to course management</li>
                  <li>3. Add modules with ScreenPal video embeds</li>
                  <li>4. Use ScreenPal ID or full embed code</li>
                </ol>
              </div>
            </div>
          </div>
        );

      case 5:
        return (
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-4">Course Summary</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Title</p>
                  <p className="font-medium">{courseData.title}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Instructor</p>
                  <p className="font-medium">{courseData.instructor}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Batch</p>
                  <p className="font-medium">{courseData.batch}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Period</p>
                  <p className="font-medium">{courseData.period}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Modules</p>
                  <p className="font-medium">{courseData.detectedModules.length} modules</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Total Lessons</p>
                  <p className="font-medium">
                    {courseData.detectedModules.reduce((total, module) => total + module.lessons, 0)} lessons
                  </p>
                </div>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">Create New Course</CardTitle>
          <CardDescription>Follow the steps to create a comprehensive course with auto-detected modules</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Progress Steps */}
          <div className="mb-8">
            <div className="flex items-center justify-between">
              {steps.map((step, index) => (
                <div key={step.id} className="flex items-center">
                  <div className={`flex items-center justify-center w-8 h-8 rounded-full ${
                    currentStep >= step.id ? 'bg-[#191970] text-white' : 'bg-gray-200 text-gray-600'
                  }`}>
                    {currentStep > step.id ? (
                      <CheckCircle className="w-4 h-4" />
                    ) : (
                      step.id
                    )}
                  </div>
                  {index < steps.length - 1 && (
                    <div className={`w-12 h-0.5 mx-2 ${
                      currentStep > step.id ? 'bg-[#191970]' : 'bg-gray-200'
                    }`} />
                  )}
                </div>
              ))}
            </div>
            <div className="mt-4">
              <h3 className="font-semibold text-gray-900">{steps[currentStep - 1].title}</h3>
              <p className="text-sm text-gray-600">{steps[currentStep - 1].description}</p>
            </div>
          </div>

          {/* Step Content */}
          {renderStepContent()}

          {/* Navigation Buttons */}
          <div className="flex justify-between mt-8">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(prev => Math.max(1, prev - 1))}
              disabled={currentStep === 1}
              className="rounded-xl"
            >
              Previous
            </Button>
            {currentStep < steps.length ? (
              <Button
                onClick={() => setCurrentStep(prev => Math.min(steps.length, prev + 1))}
                className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
              >
                Next
              </Button>
            ) : (
              <Button
                onClick={handleCreateCourse}
                className="bg-green-600 hover:bg-green-700 text-white rounded-xl"
              >
                Create Course
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default CourseCreationWizard;
