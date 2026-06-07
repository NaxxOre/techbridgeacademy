import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Edit, Image, BookOpen, List, Video, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useCourseContext, Course } from '@/contexts/CourseContext';
import EditCourseForm from './EditCourseForm';
import ModuleContentEditor from './ModuleContentEditor';
import { supabase } from '@/integrations/supabase/client';

const mapDbCourseToClient = (course: any): Course => ({
  id: course.id,
  title: course.title,
  description: course.description,
  category: course.category,
  thumbnail: null,
  thumbnailPreview: course.thumbnail_url || '',
  previewVideo: null,
  previewVideoUrl: course.preview_video_url || '',
  previewVideoEmbedCode: course.preview_video_embed_code || '',
  demoVideoEmbedCode: course.demo_video_embed_code || '',
  price: course.price,
  duration: course.duration,
  level: course.level,
  certificate: course.certificate,
  overview: course.overview,
  whatYouLearn: course.what_you_learn || [],
  requirements: course.requirements || [],
  instructor: {
    name: course.instructor_name,
    jobTitle: course.instructor_job_title,
    description: course.instructor_description,
    image: null,
    imagePreview: course.instructor_image_url || '',
  },
  modules:
    course.modules?.map((m: any) => ({
      id: m.id,
      name: m.name,
      totalDuration: m.total_duration,
      isLocked: m.is_locked,
      unlockRequiresApproval: m.unlock_requires_approval,
      videos:
        m.videos?.map((v: any) => ({
          id: v.id,
          title: v.title,
          description: v.description,
          duration: v.duration,
          embedCode: v.embed_code,
          isLocked: v.is_locked,
          file: null
        })) || [],
      files:
        m.files?.map((f: any) => ({
          id: f.id,
          title: f.title,
          description: f.description,
          file: null,
          url: f.url ?? null,
          isLocked: f.is_locked
        })) || [],
      assignments:
        m.assignments?.map((a: any) => ({
          id: a.id,
          title: a.title,
          description: a.description,
          uploadField: a.upload_field,
          isLocked: a.is_locked
        })) || [],
      quizzes:
        m.quizzes?.map((q: any) => ({
          id: q.id,
          title: q.title,
          description: q.description,
          passingScore: q.passing_score,
          isLocked: q.is_locked,
          questions:
            q.quiz_questions?.map((qq: any) => ({
              id: qq.id,
              question: qq.question,
              options: qq.options,
              correctAnswer: qq.correct_answer
            })) || []
        })) || []
    })) || [],
  totalDuration: course.total_duration,
  totalAssignments: course.total_assignments,
  status: course.status,
  createdAt: course.created_at,
  moduleUnlockSystem: course.module_unlock_system
});

const fetchCourseFromDB = async (courseId: string): Promise<Course | null> => {
  const { data, error } = await supabase
    .from('courses')
    .select(`
      *,
      modules:modules(
        *,
        videos:videos(*),
        files:files(*),
        assignments:assignments(*),
        quizzes:quizzes(*, quiz_questions:quiz_questions(*))
      )
    `)
    .eq('id', courseId)
    .single();

  if (error) {
    console.error('Failed to fetch course:', error);
    return null;
  }
  return mapDbCourseToClient(data);
};

const EditCourseManager = () => {
  const { toast } = useToast();
  const { courses, updateCourse, deleteCourse } = useCourseContext();
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [previewContent, setPreviewContent] = useState({
    thumbnail: null as File | null,
    thumbnailPreview: '',
    previewVideoEmbed: ''
  });

  const reloadSelected = async (id: string) => {
    const fresh = await fetchCourseFromDB(id);
    if (fresh) {
      updateCourse(id, fresh);
      setSelectedCourse(fresh);
    }
  };

  const handleCourseUpdate = async (updatedCourse: Course) => {
    // Persist course-level changes to DB
    const { error } = await supabase
      .from('courses')
      .update({
        title: updatedCourse.title,
        description: updatedCourse.description,
        category: updatedCourse.category,
        thumbnail_url: updatedCourse.thumbnailPreview,
        preview_video_url: updatedCourse.previewVideoUrl,
        preview_video_embed_code: updatedCourse.previewVideoEmbedCode,
        demo_video_embed_code: updatedCourse.demoVideoEmbedCode ?? '',
        price: updatedCourse.price,
        duration: updatedCourse.duration,
        level: updatedCourse.level,
        certificate: updatedCourse.certificate,
        overview: updatedCourse.overview,
        what_you_learn: updatedCourse.whatYouLearn,
        requirements: updatedCourse.requirements,
        instructor_name: updatedCourse.instructor.name,
        instructor_job_title: updatedCourse.instructor.jobTitle,
        instructor_description: updatedCourse.instructor.description,
        instructor_image_url: updatedCourse.instructor.imagePreview,
        total_duration: updatedCourse.totalDuration,
        total_assignments: updatedCourse.totalAssignments,
        status: updatedCourse.status,
        module_unlock_system: updatedCourse.moduleUnlockSystem
      })
      .eq('id', updatedCourse.id);

    if (error) {
      console.error('Course update failed:', error);
      toast({ title: 'Update failed', description: error.message, variant: 'destructive' });
      return;
    }

    await reloadSelected(updatedCourse.id);
    toast({ title: 'Course Updated', description: 'Course content has been saved.' });
  };

  const handleFileUpload = (field: 'thumbnail', file: File) => {
    if (field !== 'thumbnail') return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const updatedPreview = (e.target?.result as string) || '';
      setPreviewContent((prev) => ({ ...prev, thumbnail: file, thumbnailPreview: updatedPreview }));

      if (selectedCourse) {
        const updated = { ...selectedCourse, thumbnail: file, thumbnailPreview: updatedPreview };
        await handleCourseUpdate(updated);
      }
    };
    reader.readAsDataURL(file);
    toast({ title: 'Thumbnail updated!', description: `${file.name} has been uploaded.` });
  };

  const handleScreenPalEmbedInput = async (embedInput: string) => {
    let screenpalId = '';
    if (embedInput.includes('data-id=')) {
      const m = embedInput.match(/data-id="([^"]+)"/);
      screenpalId = m ? m[1] : '';
    } else if (embedInput.includes('screenpal.com/player/')) {
      const m = embedInput.match(/screenpal\.com\/player\/([^?]+)/);
      screenpalId = m ? m[1] : '';
    } else if (/^[a-zA-Z0-9_-]+$/.test(embedInput)) {
      screenpalId = embedInput;
    }

    if (!screenpalId || !selectedCourse) {
      toast({
        title: 'Invalid ScreenPal input',
        description: 'Please enter a valid ScreenPal ID, URL, or embed code.',
        variant: 'destructive'
      });
      return;
    }

    const embedCode = `<div class="sp-embed-player" data-id="${screenpalId}"><script src="https://go.screenpal.com/player/appearance/${screenpalId}"></script><iframe width="100%" height="100%" style="border:0;" scrolling="no" src="https://go.screenpal.com/player/${screenpalId}?width=100%&height=100%&ff=1&title=0" allowfullscreen="true"></iframe></div>`;

    setPreviewContent((prev) => ({ ...prev, previewVideoEmbed: embedCode }));
    await handleCourseUpdate({ ...selectedCourse, previewVideoEmbedCode: embedCode });
    toast({ title: 'ScreenPal video updated!', description: `Video ${screenpalId} set as preview.` });
  };

  const handleDeleteCourse = async (courseId: string, courseTitle: string) => {
    if (!confirm(`Are you sure you want to delete "${courseTitle}"? This will permanently delete the course and all its content including modules, videos, files, assignments, and quizzes. This action cannot be undone.`)) {
      return;
    }

    try {
      // Delete the course - Supabase should cascade delete related data if foreign keys are set up
      const { error } = await supabase.from('courses').delete().eq('id', courseId);

      if (error) {
        console.error('Delete failed:', error);
        toast({ title: 'Delete failed', description: error.message, variant: 'destructive' });
        return;
      }

      // Remove from course context
      deleteCourse(courseId);

      // Close the selected course if it was the one being edited
      if (selectedCourse?.id === courseId) {
        setSelectedCourse(null);
      }

      toast({ title: 'Course deleted', description: `"${courseTitle}" has been permanently deleted.` });
    } catch (error) {
      console.error('Delete error:', error);
      toast({ title: 'Delete failed', description: 'An unexpected error occurred.', variant: 'destructive' });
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
                    <p className="text-sm text-gray-600">
                      {course.modules.length} modules • {course.totalDuration} min total
                    </p>
                    <Badge
                      className={`mt-2 ${
                        course.status === 'published' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                      } border-0 rounded-lg capitalize`}
                    >
                      {course.status}
                    </Badge>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button onClick={async () => setSelectedCourse(await fetchCourseFromDB(course.id))} className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-lg">
                      <Edit className="w-4 h-4 mr-1" />
                      Edit Course
                    </Button>
                    <Button onClick={() => handleDeleteCourse(course.id, course.title)} variant="destructive" className="rounded-lg">
                      <Trash2 className="w-4 h-4 mr-1" />
                      Delete
                    </Button>
                  </div>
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
            <CardTitle className="text-xl font-bold text-gray-900">Editing: {selectedCourse.title}</CardTitle>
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
                  onUpdateCourse={async () => {
                    await reloadSelected(selectedCourse.id);
                  }}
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
                      {/* Thumbnail */}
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

                      {/* ScreenPal */}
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
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="rounded-lg"
                                onClick={async () => {
                                  setPreviewContent((p) => ({ ...p, previewVideoEmbed: '' }));
                                  await handleCourseUpdate({ ...selectedCourse, previewVideoEmbedCode: '' });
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
                                onKeyDown={async (e) => {
                                  if (e.key === 'Enter') {
                                    await handleScreenPalEmbedInput((e.currentTarget as HTMLInputElement).value);
                                    (e.currentTarget as HTMLInputElement).value = '';
                                  }
                                }}
                              />
                              <p className="text-xs text-gray-500">Example: cTjbjin2YXv or full embed code</p>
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
