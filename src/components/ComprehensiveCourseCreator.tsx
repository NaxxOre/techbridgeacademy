import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, Upload, Image, Video, Clock, BookOpen, FileText, Plus, X, Save, HelpCircle } from 'lucide-react';
import { useCourseContext, Course, Module, VideoContent, FileContent, Assignment, Instructor } from '@/contexts/CourseContext';
import ModuleCreator from './ModuleCreator';
import CourseLevelField from './CourseLevelField';

/** UUID helper that works even when crypto.randomUUID() is unavailable */
const safeId = (): string => {
  // @ts-ignore
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    // @ts-ignore
    return crypto.randomUUID();
  }
  // @ts-ignore
  const c: Crypto | undefined = typeof crypto !== 'undefined' ? crypto : undefined;
  if (c && typeof c.getRandomValues === 'function') {
    const b = new Uint8Array(16);
    c.getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40; // v4
    b[8] = (b[8] & 0x3f) | 0x80; // variant
    const h = (n: number) => n.toString(16).padStart(2, '0');
    return (
      `${h(b[0])}${h(b[1])}${h(b[2])}${h(b[3])}-` +
      `${h(b[4])}${h(b[5])}-` +
      `${h(b[6])}${h(b[7])}-` +
      `${h(b[8])}${h(b[9])}-` +
      `${h(b[10])}${h(b[11])}${h(b[12])}${h(b[13])}${h(b[14])}${h(b[15])}`
    );
  }
  const s4 = () => Math.floor((1 + Math.random()) * 0x10000).toString(16).substring(1);
  return `${s4()}${s4()}-${s4()}-${s4()}-${s4()}-${s4()}${s4()}${s4()}`;
};

const ComprehensiveCourseCreator = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { addCourse } = useCourseContext();
  const [currentStep, setCurrentStep] = useState(1);
  
  const [courseData, setCourseData] = useState({
    title: '',
    description: '',
    category: '',
    thumbnail: null as File | null,
    thumbnailPreview: '',
    price: '',
    duration: '',
    level: '',
  });

  const [mediaData, setMediaData] = useState({
    previewVideo: null as File | null,
    previewVideoUrl: '',
    previewVideoEmbedCode: '',
    certificate: false,
  });

  const [overviewData, setOverviewData] = useState({
    overview: '',
    whatYouLearn: [''],
    requirements: [''],
  });

  const [instructorData, setInstructorData] = useState<Instructor>({
    name: '',
    jobTitle: '',
    description: '',
    image: null,
    imagePreview: '',
  });

  const [modules, setModules] = useState<Module[]>([]);
  const [showModuleCreator, setShowModuleCreator] = useState(false);

  const steps = [
    { id: 1, title: 'Basic Course Info', description: 'Title, thumbnail, price, duration, category, level' },
    { id: 2, title: 'Media & Settings', description: 'Preview video, certificate settings' },
    { id: 3, title: 'Course Overview', description: 'What students will learn and requirements' },
    { id: 4, title: 'Instructor Info', description: 'Instructor details and profile' },
    { id: 5, title: 'Course Modules', description: 'Create modules with videos, files, assignments, quizzes' },
    { id: 6, title: 'Review & Publish', description: 'Final review and publish course' }
  ];

  const handleFileUpload = (field: string, file: File, step: number) => {
    if (step === 1 && field === 'thumbnail') {
      const reader = new FileReader();
      reader.onload = (e) => {
        setCourseData(prev => ({ 
          ...prev, 
          thumbnail: file,
          thumbnailPreview: e.target?.result as string
        }));
      };
      reader.readAsDataURL(file);
    } else if (step === 2 && field === 'previewVideo') {
      const videoUrl = URL.createObjectURL(file);
      setMediaData(prev => ({ 
        ...prev, 
        previewVideo: file,
        previewVideoUrl: videoUrl
      }));
    } else if (step === 4 && field === 'instructorImage') {
      const reader = new FileReader();
      reader.onload = (e) => {
        setInstructorData(prev => ({ 
          ...prev, 
          image: file,
          imagePreview: e.target?.result as string
        }));
      };
      reader.readAsDataURL(file);
    }
    
    toast({
      title: "File uploaded!",
      description: `${file.name} has been uploaded successfully.`
    });
  };

  const addListItem = (field: 'whatYouLearn' | 'requirements') => {
    setOverviewData(prev => ({
      ...prev,
      [field]: [...prev[field], '']
    }));
  };

  const updateListItem = (field: 'whatYouLearn' | 'requirements', index: number, value: string) => {
    setOverviewData(prev => ({
      ...prev,
      [field]: prev[field].map((item, i) => i === index ? value : item)
    }));
  };

  const removeListItem = (field: 'whatYouLearn' | 'requirements', index: number) => {
    setOverviewData(prev => ({
      ...prev,
      [field]: prev[field].filter((_, i) => i !== index)
    }));
  };

  const handleModuleComplete = (module: Module) => {
    setModules(prev => [...prev, module]);
    setShowModuleCreator(false);
    toast({
      title: "Module created!",
      description: `${module.name} has been added to the course.`
    });
  };

  const calculateTotalDuration = () => {
    return modules.reduce((total, module) => total + module.totalDuration, 0);
  };

  const calculateTotalAssignments = () => {
    return modules.reduce((total, module) => total + module.assignments.length + (module.quizzes?.length || 0), 0);
  };

  const validateIframeEmbed = (embedCode: string): boolean => {
    const iframeRegex = /<iframe[^>]+src\s*=\s*["']([^"']+)["'][^>]*>/i;
    return iframeRegex.test(embedCode.trim());
  };

  const handleCreateCourse = () => {
    const totalDuration = calculateTotalDuration();
    const totalAssignments = calculateTotalAssignments();
    
    const newCourse: Course = {
      id: safeId(),
      title: courseData.title,
      description: courseData.description,
      category: courseData.category,
      thumbnail: courseData.thumbnail,
      thumbnailPreview: courseData.thumbnailPreview,
      previewVideo: mediaData.previewVideo,
      previewVideoUrl: mediaData.previewVideoUrl,
      previewVideoEmbedCode: mediaData.previewVideoEmbedCode,
      price: courseData.price,
      duration: courseData.duration,
      level: courseData.level,
      certificate: mediaData.certificate,
      overview: overviewData.overview,
      whatYouLearn: overviewData.whatYouLearn.filter(item => item.trim() !== ''),
      requirements: overviewData.requirements.filter(item => item.trim() !== ''),
      instructor: instructorData,
      modules,
      totalDuration,
      totalAssignments,
      status: 'published',
      createdAt: new Date().toISOString(),
      moduleUnlockSystem: true,
    };

    addCourse(newCourse);
    
    toast({
      title: "Course created successfully!",
      description: `${courseData.title} has been published and is now available for enrollment.`
    });

    navigate('/courses');
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Course Title *</label>
              <Input
                value={courseData.title}
                onChange={(e) => setCourseData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Enter course title"
                className="rounded-xl"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Course Description *</label>
              <Textarea
                value={courseData.description}
                onChange={(e) => setCourseData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Enter course description"
                rows={4}
                className="rounded-xl"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Category *</label>
              <Input
                value={courseData.category}
                onChange={(e) => setCourseData(prev => ({ ...prev, category: e.target.value }))}
                placeholder="Enter category (e.g., Web Development, Data Science, Mobile Development)"
                className="rounded-xl"
              />
              <p className="text-sm text-gray-500 mt-1">
                Type a new category name or use existing ones like: Web Development, Data Science, Mobile Development, Design, DevOps, Programming, Business
              </p>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Course Thumbnail *</label>
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center">
                  {courseData.thumbnailPreview ? (
                    <div className="space-y-2">
                      <img 
                        src={courseData.thumbnailPreview} 
                        alt="Thumbnail preview" 
                        className="w-full h-32 object-cover rounded-lg mx-auto"
                      />
                      <p className="text-sm text-green-600">{courseData.thumbnail?.name}</p>
                    </div>
                  ) : (
                    <>
                      <Image className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-sm text-gray-500 mb-2">Upload course thumbnail</p>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    id="course-thumbnail"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileUpload('thumbnail', file, 1);
                    }}
                  />
                  <label htmlFor="course-thumbnail">
                    <Button type="button" variant="outline" className="rounded-lg cursor-pointer" asChild>
                      <span>Choose Image</span>
                    </Button>
                  </label>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Price *</label>
                  <Input
                    value={courseData.price}
                    onChange={(e) => setCourseData(prev => ({ ...prev, price: e.target.value }))}
                    placeholder="e.g., Free, $99, $199"
                    className="rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Total Duration *</label>
                  <Input
                    value={courseData.duration}
                    onChange={(e) => setCourseData(prev => ({ ...prev, duration: e.target.value }))}
                    placeholder="e.g., 2h 30m, 5 hours, 10h"
                    className="rounded-xl"
                  />
                  <p className="text-sm text-gray-500 mt-1">
                    Enter the total course duration (e.g., "2h 30m", "5 hours", "10h")
                  </p>
                </div>
                <CourseLevelField
                  value={courseData.level}
                  onChange={(value) => setCourseData(prev => ({ ...prev, level: value }))}
                />
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Preview Video Embed Code</label>
              <Textarea
                value={mediaData.previewVideoEmbedCode}
                onChange={(e) => setMediaData(prev => ({ ...prev, previewVideoEmbedCode: e.target.value }))}
                placeholder="Paste your iframe embed code here (e.g., from VdoCipher, YouTube, etc.)"
                rows={4}
                className="rounded-xl"
              />
              <p className="text-sm text-gray-500 mt-2">
                Example: &lt;iframe src="https://player.vdocipher.com/..." style="border:0;height:360px;width:640px;max-width:100%" allowFullScreen="true"&gt;&lt;/iframe&gt;
              </p>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Certificate</label>
              <select 
                value={mediaData.certificate ? 'yes' : 'no'} 
                onChange={(e) => setMediaData(prev => ({ ...prev, certificate: e.target.value === 'yes' }))}
                className="w-full border border-gray-300 rounded-xl px-3 py-2"
              >
                <option value="yes">Yes, provide certificate</option>
                <option value="no">No certificate</option>
              </select>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Course Overview *</label>
              <Textarea
                value={overviewData.overview}
                onChange={(e) => setOverviewData(prev => ({ ...prev, overview: e.target.value }))}
                placeholder="Provide a comprehensive overview of the course"
                rows={4}
                className="rounded-xl"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">What You'll Learn *</label>
              {overviewData.whatYouLearn.map((item, index) => (
                <div key={index} className="flex items-center space-x-2 mb-2">
                  <Input
                    value={item}
                    onChange={(e) => updateListItem('whatYouLearn', index, e.target.value)}
                    placeholder="Enter learning outcome"
                    className="rounded-xl flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => removeListItem('whatYouLearn', index)}
                    className="rounded-lg"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                onClick={() => addListItem('whatYouLearn')}
                className="rounded-lg"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Learning Outcome
              </Button>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Requirements *</label>
              {overviewData.requirements.map((item, index) => (
                <div key={index} className="flex items-center space-x-2 mb-2">
                  <Input
                    value={item}
                    onChange={(e) => updateListItem('requirements', index, e.target.value)}
                    placeholder="Enter requirement"
                    className="rounded-xl flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => removeListItem('requirements', index)}
                    className="rounded-lg"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                onClick={() => addListItem('requirements')}
                className="rounded-lg"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Requirement
              </Button>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Instructor Image</label>
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center">
                  {instructorData.imagePreview ? (
                    <div className="space-y-2">
                      <img 
                        src={instructorData.imagePreview} 
                        alt="Instructor" 
                        className="w-24 h-24 object-cover rounded-full mx-auto"
                      />
                      <p className="text-sm text-green-600">{instructorData.image?.name}</p>
                    </div>
                  ) : (
                    <>
                      <Image className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-sm text-gray-500 mb-2">Upload instructor photo</p>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    id="instructor-image"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileUpload('instructorImage', file, 4);
                    }}
                  />
                  <label htmlFor="instructor-image">
                    <Button type="button" variant="outline" className="rounded-lg cursor-pointer" asChild>
                      <span>Choose Image</span>
                    </Button>
                  </label>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Instructor Name *</label>
                  <Input
                    value={instructorData.name}
                    onChange={(e) => setInstructorData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Enter instructor name"
                    className="rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Job Title *</label>
                  <Input
                    value={instructorData.jobTitle}
                    onChange={(e) => setInstructorData(prev => ({ ...prev, jobTitle: e.target.value }))}
                    placeholder="e.g., Senior Full Stack Developer"
                    className="rounded-xl"
                  />
                </div>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Instructor Description *</label>
              <Textarea
                value={instructorData.description}
                onChange={(e) => setInstructorData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Tell students about the instructor's background and expertise"
                rows={4}
                className="rounded-xl"
              />
            </div>
          </div>
        );

      case 5:
        return (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Course Modules</h3>
              <Button
                onClick={() => setShowModuleCreator(true)}
                className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Module
              </Button>
            </div>
            
            {modules.length > 0 && (
              <div className="space-y-4">
                {modules.map((module, index) => (
                  <div key={module.id} className="border border-gray-200 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium text-gray-900">{module.name}</h4>
                      <div className="flex items-center space-x-2">
                        <Badge variant="secondary" className="rounded-lg">Module {index + 1}</Badge>
                        {index > 0 && (
                          <Badge variant="outline" className="bg-red-50 text-red-600 border-red-200">
                            🔒 Auto-Locked
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-4 text-sm text-gray-600">
                      <div className="flex items-center">
                        <Video className="w-4 h-4 mr-1" />
                        {module.videos.length} videos
                      </div>
                      <div className="flex items-center">
                        <FileText className="w-4 h-4 mr-1" />
                        {module.files.length} files
                      </div>
                      <div className="flex items-center">
                        <BookOpen className="w-4 h-4 mr-1" />
                        {module.assignments.length} assignments
                      </div>
                      <div className="flex items-center">
                        <HelpCircle className="w-4 h-4 mr-1" />
                        {module.quizzes?.length || 0} quizzes
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center">
                        <Clock className="w-4 h-4 mr-1 text-gray-500" />
                        <span className="text-sm text-gray-500">{module.totalDuration} minutes</span>
                      </div>
                      {index > 0 && (
                        <p className="text-xs text-orange-600">
                          ⚠️ Unlocks only after admin approves previous module assignments/quizzes
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {modules.length === 0 && (
              <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-xl">
                <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No modules created yet. Click "Add Module" to get started.</p>
              </div>
            )}

            {showModuleCreator && (
              <ModuleCreator
                onComplete={handleModuleComplete}
                onCancel={() => setShowModuleCreator(false)}
              />
            )}
          </div>
        );

      case 6:
        return (
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-4">Course Summary</h3>
              <div className="grid md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-600 mb-1">Title</p>
                  <p className="font-medium">{courseData.title}</p>
                </div>
                <div>
                  <p className="text-gray-600 mb-1">Price</p>
                  <p className="font-medium">{courseData.price}</p>
                </div>
                <div>
                  <p className="text-gray-600 mb-1">Total Duration</p>
                  <p className="font-medium">{courseData.duration}</p>
                </div>
                <div>
                  <p className="text-gray-600 mb-1">Category</p>
                  <p className="font-medium">{courseData.category}</p>
                </div>
                <div>
                  <p className="text-gray-600 mb-1">Level</p>
                  <p className="font-medium">{courseData.level}</p>
                </div>
                <div>
                  <p className="text-gray-600 mb-1">Certificate</p>
                  <p className="font-medium">{mediaData.certificate ? 'Yes' : 'No'}</p>
                </div>
                <div>
                  <p className="text-gray-600 mb-1">Instructor</p>
                  <p className="font-medium">{instructorData.name}</p>
                </div>
                <div>
                  <p className="text-gray-600 mb-1">Modules</p>
                  <p className="font-medium">{modules.length} modules ({modules.length > 1 ? `${modules.length - 1} auto-locked` : 'none locked'})</p>
                </div>
                <div>
                  <p className="text-gray-600 mb-1">Assignments & Quizzes</p>
                  <p className="font-medium">{calculateTotalAssignments()} total</p>
                </div>
              </div>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <h4 className="font-medium text-blue-900 mb-2">🔒 Module Locking System Enabled</h4>
              <p className="text-sm text-blue-700">
                Only the first module will be unlocked. Subsequent modules will automatically lock and can only be unlocked by admin approval after reviewing student assignments and quizzes.
              </p>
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
          <CardDescription>Follow the comprehensive steps to create a complete course with auto-locking modules</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Progress Steps */}
          <div className="mb-8">
            <div className="flex items-center justify-between">
              {steps.map((step, index) => (
                <div key={step.id} className="flex items-center">
                  <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm ${
                    currentStep >= step.id ? 'bg-[#191970] text-white' : 'bg-gray-200 text-gray-600'
                  }`}>
                    {currentStep > step.id ? (
                      <CheckCircle className="w-4 h-4" />
                    ) : (
                      step.id
                    )}
                  </div>
                  {index < steps.length - 1 && (
                    <div className={`w-8 h-0.5 mx-2 ${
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
                <Save className="w-4 h-4 mr-2" />
                Publish Course with Auto-Lock System
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ComprehensiveCourseCreator;
