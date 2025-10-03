
import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface VideoContent {
  id: string;
  title: string;
  description: string;
  file: File | null;
  duration: number; // in minutes
  streamableUrl?: string; // Legacy field for backwards compatibility
  embedCode?: string; // New field for iframe embed codes
  isLocked?: boolean; // New field for access control
}

interface FileContent {
  id: string;
  title: string;
  description: string;
  file: File | null;
  isLocked?: boolean; // New field for access control
}

interface Assignment {
  id: string;
  title: string;
  description: string;
  uploadField: string;
  isLocked?: boolean; // New field for access control
}

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number; // Index of correct answer (0-3)
}

interface Quiz {
  id: string;
  title: string;
  description: string;
  questions: QuizQuestion[];
  passingScore: number; // Minimum score to pass (out of 100)
  isLocked?: boolean; // New field for access control
}

interface Module {
  id: string;
  name: string;
  videos: VideoContent[];
  files: FileContent[];
  assignments: Assignment[];
  quizzes: Quiz[]; // New field for quizzes
  totalDuration: number;
  isLocked?: boolean; // Module-level locking
  unlockRequiresApproval?: boolean; // Requires admin approval to unlock next module
}

interface Instructor {
  name: string;
  jobTitle: string;
  description: string;
  image: File | null;
  imagePreview: string;
}

interface Course {
  id: string;
  title: string;
  description: string;
  category: string;
  thumbnail: File | null;
  thumbnailPreview: string;
  previewVideo: File | null;
  previewVideoUrl: string;
  previewVideoEmbedCode: string; // New field for iframe embed codes
  demoVideoEmbedCode?: string; // New field for demo video
  price: string;
  duration: string; // Manual duration field set by admin (removed weeks field)
  level: string; // Add level field
  certificate: boolean;
  overview: string;
  whatYouLearn: string[];
  requirements: string[];
  instructor: Instructor;
  modules: Module[];
  totalDuration: number;
  totalAssignments: number;
  status: 'draft' | 'published';
  createdAt: string;
  moduleUnlockSystem: boolean; // New field for unlock system
}

interface CourseContextType {
  courses: Course[];
  addCourse: (course: Course) => void;
  updateCourse: (id: string, course: Partial<Course>) => void;
  getCourse: (id: string) => Course | undefined;
  publishCourse: (id: string) => void;
  unlockNextModule: (courseId: string, currentModuleId: string, userId?: string) => void;
}

const CourseContext = createContext<CourseContextType | undefined>(undefined);

export const CourseProvider = ({ children }: { children: React.ReactNode }) => {
  const [courses, setCourses] = useState<Course[]>([]);

  // Load courses from Supabase on initialization
  useEffect(() => {
    const loadCourses = async () => {
      try {
        const { data: coursesData, error } = await supabase
          .from('courses')
          .select(`
            *,
            modules:modules(
              *,
              videos:videos(*),
              files:files(*),
              assignments:assignments(*),
              quizzes:quizzes(
                *,
                quiz_questions:quiz_questions(*)
              )
            )
          `)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Error loading courses from database:', error);
          return;
        }

        if (coursesData) {
          const formattedCourses = coursesData.map(course => ({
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
            modules: course.modules?.map((module: any) => ({
              id: module.id,
              name: module.name,
              totalDuration: module.total_duration,
              isLocked: module.is_locked,
              unlockRequiresApproval: module.unlock_requires_approval,
              videos: module.videos?.map((video: any) => ({
                id: video.id,
                title: video.title,
                description: video.description,
                duration: video.duration,
                embedCode: video.embed_code,
                isLocked: video.is_locked,
                file: null
              })) || [],
              files: module.files?.map((file: any) => ({
                id: file.id,
                title: file.title,
                description: file.description,
                file: null,
                isLocked: file.is_locked
              })) || [],
              assignments: module.assignments?.map((assignment: any) => ({
                id: assignment.id,
                title: assignment.title,
                description: assignment.description,
                uploadField: assignment.upload_field,
                isLocked: assignment.is_locked
              })) || [],
              quizzes: module.quizzes?.map((quiz: any) => ({
                id: quiz.id,
                title: quiz.title,
                description: quiz.description,
                passingScore: quiz.passing_score,
                isLocked: quiz.is_locked,
                questions: quiz.quiz_questions?.map((question: any) => ({
                  id: question.id,
                  question: question.question,
                  options: question.options,
                  correctAnswer: question.correct_answer
                })) || []
              })) || []
            })) || [],
            totalDuration: course.total_duration,
            totalAssignments: course.total_assignments,
            status: course.status as 'draft' | 'published',
            createdAt: course.created_at,
            moduleUnlockSystem: course.module_unlock_system
          }));

          setCourses(formattedCourses);
          console.log('Loaded courses from database:', formattedCourses.length, 'courses');
        }
      } catch (error) {
        console.error('Error loading courses from database:', error);
      }
    };

    loadCourses();
  }, []);

  // Helper function to check if a module has assignments or quizzes
  const moduleHasAssignmentsOrQuizzes = (module: Module) => {
    return (module.assignments && module.assignments.length > 0) || 
           (module.quizzes && module.quizzes.length > 0);
  };

  // Helper function to check if user has completed all assignments/quizzes in a module
  const hasUserCompletedModule = async (courseId: string, moduleId: string, userId?: string) => {
    if (!userId) {
      console.log('❌ hasUserCompletedModule: No userId provided');
      return false;
    }
    
    const course = courses.find(c => c.id === courseId);
    if (!course) {
      console.log('❌ hasUserCompletedModule: Course not found:', courseId);
      return false;
    }
    
    const module = course.modules.find(m => m.id === moduleId);
    if (!module) {
      console.log('❌ hasUserCompletedModule: Module not found:', moduleId);
      return false;
    }
    
    // Get all approved submissions for this user from Supabase
    try {
      const { data, error } = await supabase
        .from('submissions')
        .select('assignment_id, type, status')
        .eq('user_id', userId)
        .eq('course_id', courseId)
        .eq('status', 'approved');

      if (error) {
        console.error('❌ Error fetching submissions:', error);
        return false;
      }

      const userSubmissions = data || [];
      console.log('📊 User submissions for module check:', {
        userId,
        moduleId,
        totalSubmissions: userSubmissions.length,
        submissions: userSubmissions
      });
      
      // Check if all assignments in this module are completed and approved
      const moduleAssignments = module.assignments || [];
      const moduleQuizzes = module.quizzes || [];
      
      console.log('📝 Module requirements:', {
        moduleId,
        moduleName: module.name,
        assignmentCount: moduleAssignments.length,
        assignmentIds: moduleAssignments.map(a => a.id),
        quizCount: moduleQuizzes.length,
        quizIds: moduleQuizzes.map(q => q.id)
      });
      
      for (const assignment of moduleAssignments) {
        const hasApprovedSubmission = userSubmissions.some((sub: any) => 
          sub.assignment_id === assignment.id && sub.type === 'assignment'
        );
        if (!hasApprovedSubmission) {
          console.log(`❌ Assignment "${assignment.title}" (${assignment.id}) not completed for user ${userId}`);
          return false;
        } else {
          console.log(`✅ Assignment "${assignment.title}" (${assignment.id}) completed`);
        }
      }
      
      for (const quiz of moduleQuizzes) {
        const hasApprovedSubmission = userSubmissions.some((sub: any) => 
          sub.assignment_id === quiz.id && sub.type === 'quiz'
        );
        if (!hasApprovedSubmission) {
          console.log(`❌ Quiz "${quiz.title}" (${quiz.id}) not completed for user ${userId}`);
          return false;
        } else {
          console.log(`✅ Quiz "${quiz.title}" (${quiz.id}) completed`);
        }
      }
      
      console.log(`✅ User ${userId} has completed all requirements for module "${module.name}" (${moduleId})`);
      return true;
    } catch (error) {
      console.error('Error checking module completion:', error);
      return false;
    }
  };

  const addCourse = async (course: Course) => {
    console.log('Adding course to database:', course.id, course.title);
    
    try {
      // Insert course into database
      const { data: courseData, error: courseError } = await supabase
        .from('courses')
        .insert({
          id: course.id,
          title: course.title,
          description: course.description,
          category: course.category,
          thumbnail_url: course.thumbnailPreview,
          preview_video_url: course.previewVideoUrl,
          preview_video_embed_code: course.previewVideoEmbedCode,
          demo_video_embed_code: course.demoVideoEmbedCode,
          price: course.price,
          duration: course.duration,
          level: course.level,
          certificate: course.certificate,
          overview: course.overview,
          what_you_learn: course.whatYouLearn,
          requirements: course.requirements,
          instructor_name: course.instructor.name,
          instructor_job_title: course.instructor.jobTitle,
          instructor_description: course.instructor.description,
          instructor_image_url: course.instructor.imagePreview,
          total_duration: course.totalDuration,
          total_assignments: course.totalAssignments,
          status: course.status,
          module_unlock_system: course.moduleUnlockSystem
        })
        .select()
        .single();

      if (courseError) {
        console.error('Error inserting course:', courseError);
        throw courseError;
      }

      // Insert modules
      for (let i = 0; i < course.modules.length; i++) {
        const module = course.modules[i];
        const shouldLock = i > 0 && moduleHasAssignmentsOrQuizzes(course.modules[i - 1]);
        
        const { data: moduleData, error: moduleError } = await supabase
          .from('modules')
          .insert({
            id: module.id,
            course_id: course.id,
            name: module.name,
            module_order: i + 1,
            total_duration: module.totalDuration,
            is_locked: shouldLock,
            unlock_requires_approval: moduleHasAssignmentsOrQuizzes(module)
          })
          .select()
          .single();

        if (moduleError) {
          console.error('Error inserting module:', moduleError);
          continue;
        }

        // Insert videos
        for (let j = 0; j < module.videos.length; j++) {
          const video = module.videos[j];
          await supabase
            .from('videos')
            .insert({
              id: video.id,
              module_id: module.id,
              title: video.title,
              description: video.description,
              duration: video.duration,
              embed_code: video.embedCode,
              video_order: j + 1,
              is_locked: shouldLock
            });
        }

        // Insert files
        for (let j = 0; j < module.files.length; j++) {
          const file = module.files[j];
          await supabase
            .from('files')
            .insert({
              id: file.id,
              module_id: module.id,
              title: file.title,
              description: file.description,
              file_order: j + 1,
              is_locked: shouldLock
            });
        }

        // Insert assignments
        for (let j = 0; j < module.assignments.length; j++) {
          const assignment = module.assignments[j];
          await supabase
            .from('assignments')
            .insert({
              id: assignment.id,
              module_id: module.id,
              title: assignment.title,
              description: assignment.description,
              upload_field: assignment.uploadField,
              assignment_order: j + 1,
              is_locked: shouldLock
            });
        }

        // Insert quizzes and questions
        for (let j = 0; j < module.quizzes.length; j++) {
          const quiz = module.quizzes[j];
          await supabase
            .from('quizzes')
            .insert({
              id: quiz.id,
              module_id: module.id,
              title: quiz.title,
              description: quiz.description,
              passing_score: quiz.passingScore,
              quiz_order: j + 1,
              is_locked: shouldLock
            });

          // Insert quiz questions
          for (let k = 0; k < quiz.questions.length; k++) {
            const question = quiz.questions[k];
            await supabase
              .from('quiz_questions')
              .insert({
                id: question.id,
                quiz_id: quiz.id,
                question: question.question,
                options: question.options,
                correct_answer: question.correctAnswer,
                question_order: k + 1
              });
          }
        }
      }

      // Reload courses from database
      const { data: coursesData, error } = await supabase
        .from('courses')
        .select(`
          *,
          modules:modules(
            *,
            videos:videos(*),
            files:files(*),
            assignments:assignments(*),
            quizzes:quizzes(
              *,
              quiz_questions:quiz_questions(*)
            )
          )
        `)
        .order('created_at', { ascending: false });

      if (!error && coursesData) {
        const formattedCourses = coursesData.map(course => ({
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
          modules: course.modules?.map((module: any) => ({
            id: module.id,
            name: module.name,
            totalDuration: module.total_duration,
            isLocked: module.is_locked,
            unlockRequiresApproval: module.unlock_requires_approval,
            videos: module.videos?.map((video: any) => ({
              id: video.id,
              title: video.title,
              description: video.description,
              duration: video.duration,
              embedCode: video.embed_code,
              isLocked: video.is_locked,
              file: null
            })) || [],
            files: module.files?.map((file: any) => ({
              id: file.id,
              title: file.title,
              description: file.description,
              file: null,
              isLocked: file.is_locked
            })) || [],
            assignments: module.assignments?.map((assignment: any) => ({
              id: assignment.id,
              title: assignment.title,
              description: assignment.description,
              uploadField: assignment.upload_field,
              isLocked: assignment.is_locked
            })) || [],
            quizzes: module.quizzes?.map((quiz: any) => ({
              id: quiz.id,
              title: quiz.title,
              description: quiz.description,
              passingScore: quiz.passing_score,
              isLocked: quiz.is_locked,
              questions: quiz.quiz_questions?.map((question: any) => ({
                id: question.id,
                question: question.question,
                options: question.options,
                correctAnswer: question.correct_answer
              })) || []
            })) || []
          })) || [],
          totalDuration: course.total_duration,
          totalAssignments: course.total_assignments,
          status: course.status as 'draft' | 'published',
          createdAt: course.created_at,
          moduleUnlockSystem: course.module_unlock_system
        }));

        setCourses(formattedCourses);
        console.log('Course added successfully and courses reloaded from database');
      }
    } catch (error) {
      console.error('Error adding course to database:', error);
      throw error;
    }
  };

  const updateCourse = (id: string, updates: Partial<Course>) => {
    console.log('Updating course:', id, updates);
    setCourses(prev => {
      const updatedCourses = prev.map(course => 
        course.id === id ? { 
          ...course, 
          ...updates,
          // Ensure module locking is preserved during updates
          modules: updates.modules ? updates.modules : course.modules
        } : course
      );
      console.log('Course updated successfully:', updatedCourses.find(c => c.id === id));
      return updatedCourses;
    });
  };

  const getCourse = (id: string) => {
    console.log('Looking for course with ID:', id);
    console.log('Available courses:', courses.map(c => ({ id: c.id, title: c.title })));
    
    // Normalize the search ID - remove any URL encoding or extra characters
    const normalizedSearchId = decodeURIComponent(id).trim();
    console.log('Normalized search ID:', normalizedSearchId);
    
    // Try different matching strategies
    let course = courses.find(course => {
      const courseId = course.id.toString();
      console.log(`Comparing "${courseId}" with "${normalizedSearchId}"`);
      return courseId === normalizedSearchId ||
             courseId === id ||
             course.id === normalizedSearchId ||
             course.id === id;
    });
    
    // If not found, try partial matches
    if (!course) {
      course = courses.find(course => {
        const courseId = course.id.toString();
        return normalizedSearchId.includes(courseId) || courseId.includes(normalizedSearchId);
      });
    }
    
    console.log('Found course:', course ? course.title : 'Not found');
    return course;
  };

  const publishCourse = (id: string) => {
    updateCourse(id, { status: 'published' });
  };

  const unlockNextModule = async (courseId: string, currentModuleId: string, userId?: string) => {
    console.log('🔓 Attempting to unlock next module for course:', courseId, 'current module:', currentModuleId, 'user:', userId);
    
    // Only proceed if we have a userId (this ensures it's called after assignment/quiz approval, not enrollment approval)
    if (!userId) {
      console.log('❌ No userId provided - this should only be called when approving assignment/quiz submissions');
      return;
    }
    
    // Verify that the user has actually completed the current module's requirements
    const hasCompleted = await hasUserCompletedModule(courseId, currentModuleId, userId);
    if (!hasCompleted) {
      console.log('❌ User has not completed all requirements for current module');
      return;
    }
    
    // Find the course and next module
    const course = courses.find(c => c.id === courseId);
    if (!course) {
      console.log('❌ Course not found');
      return;
    }

    const currentModuleIndex = course.modules.findIndex(m => m.id === currentModuleId);
    console.log('📍 Current module index:', currentModuleIndex, 'Total modules:', course.modules.length);
    
    if (currentModuleIndex >= 0 && currentModuleIndex < course.modules.length - 1) {
      const nextModuleIndex = currentModuleIndex + 1;
      const nextModule = course.modules[nextModuleIndex];
      
      console.log('🎯 Unlocking module at index:', nextModuleIndex, 'Module ID:', nextModule.id, 'Module name:', nextModule.name);
      
      // Unlock the next module in Supabase database
      try {
        // Update the module
        const { error: moduleError } = await supabase
          .from('modules')
          .update({ is_locked: false })
          .eq('id', nextModule.id);

        if (moduleError) {
          console.error('Error unlocking module in database:', moduleError);
          return;
        }

        // Update all videos in the next module
        if (nextModule.videos && nextModule.videos.length > 0) {
          const { error: videosError } = await supabase
            .from('videos')
            .update({ is_locked: false })
            .eq('module_id', nextModule.id);

          if (videosError) {
            console.error('Error unlocking videos:', videosError);
          }
        }

        // Update all files in the next module
        if (nextModule.files && nextModule.files.length > 0) {
          const { error: filesError } = await supabase
            .from('files')
            .update({ is_locked: false })
            .eq('module_id', nextModule.id);

          if (filesError) {
            console.error('Error unlocking files:', filesError);
          }
        }

        // Update all assignments in the next module
        if (nextModule.assignments && nextModule.assignments.length > 0) {
          const { error: assignmentsError } = await supabase
            .from('assignments')
            .update({ is_locked: false })
            .eq('module_id', nextModule.id);

          if (assignmentsError) {
            console.error('Error unlocking assignments:', assignmentsError);
          }
        }

        // Update all quizzes in the next module
        if (nextModule.quizzes && nextModule.quizzes.length > 0) {
          const { error: quizzesError } = await supabase
            .from('quizzes')
            .update({ is_locked: false })
            .eq('module_id', nextModule.id);

          if (quizzesError) {
            console.error('Error unlocking quizzes:', quizzesError);
          }
        }

        console.log('✅ Next module unlocked in database successfully');
        
        // Update local state
        setCourses(prev => {
          return prev.map(c => {
            if (c.id === courseId) {
              const updatedModules = [...c.modules];
              
              updatedModules[nextModuleIndex] = { 
                ...updatedModules[nextModuleIndex],
                isLocked: false,
                videos: updatedModules[nextModuleIndex].videos?.map(video => ({ ...video, isLocked: false })) || [],
                files: updatedModules[nextModuleIndex].files?.map(file => ({ ...file, isLocked: false })) || [],
                assignments: updatedModules[nextModuleIndex].assignments?.map(assignment => ({ ...assignment, isLocked: false })) || [],
                quizzes: updatedModules[nextModuleIndex].quizzes?.map(quiz => ({ ...quiz, isLocked: false })) || []
              };
              
              const updatedCourse = { ...c, modules: updatedModules };
              
              // Trigger a re-render
              setTimeout(() => {
                console.log('🔄 Dispatching courseUpdated event');
                window.dispatchEvent(new CustomEvent('courseUpdated', { detail: { courseId, unlockedModuleId: nextModule.id } }));
              }, 100);
              
              return updatedCourse;
            }
            return c;
          });
        });
      } catch (error) {
        console.error('Error unlocking next module:', error);
      }
    } else {
      console.log('⚠️ Cannot unlock next module - already at last module or invalid index');
    }
  };

  return (
    <CourseContext.Provider value={{
      courses,
      addCourse,
      updateCourse,
      getCourse,
      publishCourse,
      unlockNextModule
    }}>
      {children}
    </CourseContext.Provider>
  );
};

export const useCourseContext = () => {
  const context = useContext(CourseContext);
  if (!context) {
    throw new Error('useCourseContext must be used within CourseProvider');
  }
  return context;
};

export type { Course, Module, VideoContent, FileContent, Assignment, Quiz, QuizQuestion, Instructor };
