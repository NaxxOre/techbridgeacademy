import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { notifyAdminTelegram } from '@/lib/telegramNotifications';

/* =========================
   Types
   ========================= */

interface VideoContent {
  id: string;
  title: string;
  description: string;
  file: File | null;
  duration: number; // minutes
  streamableUrl?: string;
  embedCode?: string;
  isLocked?: boolean;
}

interface FileContent {
  id: string;
  title: string;
  description: string;
  file: File | null;
  url?: string | null;
  isLocked?: boolean;
}

interface Assignment {
  id: string;
  title: string;
  description: string;
  uploadField: string;
  isLocked?: boolean;
}

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number; // 0-3
}

interface Quiz {
  id: string;
  title: string;
  description: string;
  questions: QuizQuestion[];
  passingScore: number; // out of 100
  isLocked?: boolean;
}

interface Module {
  id: string;
  name: string;
  videos: VideoContent[];
  files: FileContent[];
  assignments: Assignment[];
  quizzes: Quiz[];
  totalDuration: number;
  isLocked?: boolean;
  unlockRequiresApproval?: boolean;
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
  previewVideoEmbedCode: string;
  demoVideoEmbedCode?: string;
  price: string;
  duration: string;
  level: string;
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
  moduleUnlockSystem: boolean;
}

interface CourseContextType {
  courses: Course[];
  addCourse: (course: Course) => Promise<void>;
  updateCourse: (id: string, course: Partial<Course>) => void; // local update (UI)
  getCourse: (id: string) => Course | undefined;
  publishCourse: (id: string) => void; // local
  deleteCourse: (id: string) => void; // local
  unlockNextModule: (courseId: string, currentModuleId: string, userId?: string) => Promise<void>;
}

/* =========================
   Context
   ========================= */

const CourseContext = createContext<CourseContextType | undefined>(undefined);

export const CourseProvider = ({ children }: { children: React.ReactNode }) => {
  const [courses, setCourses] = useState<Course[]>([]);

  // Load courses from Supabase on mount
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
          const formatted: Course[] = coursesData.map((course: any) => ({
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
              course.modules?.map((module: any) => ({
                id: module.id,
                name: module.name,
                totalDuration: module.total_duration,
                isLocked: module.is_locked,
                unlockRequiresApproval: module.unlock_requires_approval,
                videos:
                  module.videos?.map((video: any) => ({
                    id: video.id,
                    title: video.title,
                    description: video.description,
                    duration: video.duration,
                    embedCode: video.embed_code,
                    isLocked: video.is_locked,
                    file: null,
                  })) || [],
                files:
                  module.files?.map((file: any) => ({
                    id: file.id,
                    title: file.title,
                    description: file.description,
                    file: null,
                    url: file.url ?? null,
                    isLocked: file.is_locked,
                  })) || [],
                assignments:
                  module.assignments?.map((assignment: any) => ({
                    id: assignment.id,
                    title: assignment.title,
                    description: assignment.description,
                    uploadField: assignment.upload_field,
                    isLocked: assignment.is_locked,
                  })) || [],
                quizzes:
                  module.quizzes?.map((quiz: any) => ({
                    id: quiz.id,
                    title: quiz.title,
                    description: quiz.description,
                    passingScore: quiz.passing_score,
                    isLocked: quiz.is_locked,
                    questions:
                      quiz.quiz_questions?.map((q: any) => ({
                        id: q.id,
                        question: q.question,
                        options: q.options,
                        correctAnswer: q.correct_answer,
                      })) || [],
                  })) || [],
              })) || [],
            totalDuration: course.total_duration,
            totalAssignments: course.total_assignments,
            status: course.status as 'draft' | 'published',
            createdAt: course.created_at,
            moduleUnlockSystem: course.module_unlock_system,
          }));

          setCourses(formatted);
          // Courses loaded
        }
      } catch (err) {
        console.error('Error loading courses from database:', err);
      }
    };

    loadCourses();
  }, []);

  /* =========================
     Helpers
     ========================= */

  const moduleHasAssignmentsOrQuizzes = (module: Module) =>
    (module.assignments?.length ?? 0) > 0 || (module.quizzes?.length ?? 0) > 0;

  const hasUserCompletedModule = async (
    courseId: string,
    moduleId: string,
    userId?: string
  ) => {
    if (!userId) return false;

    const course = courses.find((c) => c.id === courseId);
    if (!course) return false;

    const mod = course.modules.find((m) => m.id === moduleId);
    if (!mod) return false;

    try {
      const { data, error } = await supabase
        .from('submissions')
        .select('assignment_id, type, status')
        .eq('user_id', userId)
        .eq('course_id', courseId)
        .eq('status', 'approved');

      if (error) {
        console.error('Error fetching submissions:', error);
        return false;
      }

      const subs = data || [];

      for (const a of mod.assignments || []) {
        const ok = subs.some((s: any) => s.assignment_id === a.id && s.type === 'assignment');
        if (!ok) return false;
      }

      for (const q of mod.quizzes || []) {
        const ok = subs.some((s: any) => s.assignment_id === q.id && s.type === 'quiz');
        if (!ok) return false;
      }

      return true;
    } catch (err) {
      console.error('Error checking module completion:', err);
      return false;
    }
  };

  /* =========================
     Actions
     ========================= */

  const addCourse = async (course: Course) => {
    // Adding course

    // Insert course
    const { error: courseError } = await supabase.from('courses').insert({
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
      module_unlock_system: course.moduleUnlockSystem,
    });

    if (courseError) {
      console.error('Error inserting course:', courseError);
      throw courseError;
    }

    // Insert modules + content
    for (let i = 0; i < course.modules.length; i++) {
      const m = course.modules[i];
      const shouldLock = i > 0 && moduleHasAssignmentsOrQuizzes(course.modules[i - 1]);

      const { error: moduleError } = await supabase.from('modules').insert({
        id: m.id,
        course_id: course.id,
        name: m.name,
        module_order: i + 1,
        total_duration: m.totalDuration,
        is_locked: shouldLock,
        unlock_requires_approval: moduleHasAssignmentsOrQuizzes(m),
      });
      if (moduleError) throw moduleError;

      // videos
      for (let j = 0; j < (m.videos || []).length; j++) {
        const v = m.videos[j];
        const { error } = await supabase.from('videos').insert({
          id: v.id,
          module_id: m.id,
          title: v.title,
          description: v.description,
          duration: v.duration,
          embed_code: v.embedCode,
          video_order: j + 1,
          is_locked: shouldLock,
        });
        if (error) throw error;
      }

      // files
      for (let j = 0; j < (m.files || []).length; j++) {
        const f = m.files[j];
        const { error } = await supabase.from('files').insert({
          id: f.id,
          module_id: m.id,
          title: f.title,
          description: f.description,
          url: f.url ?? null,
          file_order: j + 1,
          is_locked: shouldLock,
        });
        if (error) throw error;
      }

      // assignments
      for (let j = 0; j < (m.assignments || []).length; j++) {
        const a = m.assignments[j];
        const { error } = await supabase.from('assignments').insert({
          id: a.id,
          module_id: m.id,
          title: a.title,
          description: a.description,
          upload_field: a.uploadField,
          assignment_order: j + 1,
          is_locked: shouldLock,
        });
        if (error) throw error;
      }

      // quizzes + questions
      for (let j = 0; j < (m.quizzes || []).length; j++) {
        const q = m.quizzes[j];
        const { error: qErr } = await supabase.from('quizzes').insert({
          id: q.id,
          module_id: m.id,
          title: q.title,
          description: q.description,
          passing_score: q.passingScore,
          quiz_order: j + 1,
          is_locked: shouldLock,
        });
        if (qErr) throw qErr;

        for (let k = 0; k < (q.questions || []).length; k++) {
          const qq = q.questions[k];
          const { error } = await supabase.from('quiz_questions').insert({
            id: qq.id,
            quiz_id: q.id,
            question: qq.question,
            options: qq.options,
            correct_answer: qq.correctAnswer,
            question_order: k + 1,
          });
          if (error) throw error;
        }
      }
    }

    // Reload fresh data
    const { data: fresh, error: reloadErr } = await supabase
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

    if (!reloadErr && fresh) {
      const mapped: Course[] = fresh.map((course: any) => ({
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
          course.modules?.map((module: any) => ({
            id: module.id,
            name: module.name,
            totalDuration: module.total_duration,
            isLocked: module.is_locked,
            unlockRequiresApproval: module.unlock_requires_approval,
            videos:
              module.videos?.map((video: any) => ({
                id: video.id,
                title: video.title,
                description: video.description,
                duration: video.duration,
                embedCode: video.embed_code,
                isLocked: video.is_locked,
                file: null,
              })) || [],
            files:
              module.files?.map((file: any) => ({
                id: file.id,
                title: file.title,
                description: file.description,
                file: null,
                url: file.url ?? null,
                isLocked: file.is_locked,
              })) || [],
            assignments:
              module.assignments?.map((assignment: any) => ({
                id: assignment.id,
                title: assignment.title,
                description: assignment.description,
                uploadField: assignment.upload_field,
                isLocked: assignment.is_locked,
              })) || [],
            quizzes:
              module.quizzes?.map((quiz: any) => ({
                id: quiz.id,
                title: quiz.title,
                description: quiz.description,
                passingScore: quiz.passing_score,
                isLocked: quiz.is_locked,
                questions:
                  quiz.quiz_questions?.map((q: any) => ({
                    id: q.id,
                    question: q.question,
                    options: q.options,
                    correctAnswer: q.correct_answer,
                  })) || [],
              })) || [],
          })) || [],
        totalDuration: course.total_duration,
        totalAssignments: course.total_assignments,
        status: course.status as 'draft' | 'published',
        createdAt: course.created_at,
        moduleUnlockSystem: course.module_unlock_system,
      }));

      setCourses(mapped);
      // Course added and reloaded
    }
  };

  // Local UI update (does not persist by itself)
  const updateCourse = (id: string, updates: Partial<Course>) => {
    setCourses((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              ...updates,
              modules: updates.modules ? updates.modules : c.modules,
            }
          : c
      )
    );
  };

  const getCourse = (id: string) => {
    const normalized = decodeURIComponent(id).trim();
    return (
      courses.find((c) => c.id === normalized) ||
      courses.find((c) => c.id === id) ||
      courses.find((c) => normalized.includes(c.id) || c.id.includes(normalized))
    );
  };

  const publishCourse = (id: string) => {
    updateCourse(id, { status: 'published' });
  };

  const deleteCourse = (id: string) => {
    setCourses((prev) => prev.filter((c) => c.id !== id));
  };

  const unlockNextModule = async (courseId: string, currentModuleId: string, userId?: string) => {
    if (!userId) return;

    const completed = await hasUserCompletedModule(courseId, currentModuleId, userId);
    if (!completed) return;

    const course = courses.find((c) => c.id === courseId);
    if (!course) return;

    const currentIdx = course.modules.findIndex((m) => m.id === currentModuleId);
    if (currentIdx < 0 || currentIdx >= course.modules.length - 1) return;

    const nextIdx = currentIdx + 1;
    const nextMod = course.modules[nextIdx];

    // DB unlock
    try {
      const { error: mErr } = await supabase.from('modules').update({ is_locked: false }).eq('id', nextMod.id);
      if (mErr) throw mErr;

      if ((nextMod.videos?.length ?? 0) > 0) {
        await supabase.from('videos').update({ is_locked: false }).eq('module_id', nextMod.id);
      }
      if ((nextMod.files?.length ?? 0) > 0) {
        await supabase.from('files').update({ is_locked: false }).eq('module_id', nextMod.id);
      }
      if ((nextMod.assignments?.length ?? 0) > 0) {
        await supabase.from('assignments').update({ is_locked: false }).eq('module_id', nextMod.id);
      }
      if ((nextMod.quizzes?.length ?? 0) > 0) {
        await supabase.from('quizzes').update({ is_locked: false }).eq('module_id', nextMod.id);
      }

      void notifyAdminTelegram({
        type: 'module_unlocked',
        courseId,
        moduleId: nextMod.id,
        userId,
      });

      // Local unlock
      setCourses((prev) =>
        prev.map((c) => {
          if (c.id !== courseId) return c;
          const mods = [...c.modules];
          mods[nextIdx] = {
            ...mods[nextIdx],
            isLocked: false,
            videos: (mods[nextIdx].videos || []).map((v) => ({ ...v, isLocked: false })),
            files: (mods[nextIdx].files || []).map((f) => ({ ...f, isLocked: false })),
            assignments: (mods[nextIdx].assignments || []).map((a) => ({ ...a, isLocked: false })),
            quizzes: (mods[nextIdx].quizzes || []).map((q) => ({ ...q, isLocked: false })),
          };
          const updated = { ...c, modules: mods };

          // Let any listeners refresh views
          if (typeof window !== 'undefined') {
            setTimeout(() => {
              window.dispatchEvent(
                new CustomEvent('courseUpdated', {
                  detail: { courseId, unlockedModuleId: nextMod.id },
                })
              );
            }, 100);
          }
          return updated;
        })
      );
    } catch (err) {
      console.error('Error unlocking next module:', err);
    }
  };

  return (
    <CourseContext.Provider
      value={{
        courses,
        addCourse,
        updateCourse,
        getCourse,
        publishCourse,
        deleteCourse,
        unlockNextModule,
      }}
    >
      {children}
    </CourseContext.Provider>
  );
};

export const useCourseContext = () => {
  const ctx = useContext(CourseContext);
  if (!ctx) throw new Error('useCourseContext must be used within CourseProvider');
  return ctx;
};

export type {
  Course,
  Module,
  VideoContent,
  FileContent,
  Assignment,
  Quiz,
  QuizQuestion,
  Instructor,
};
