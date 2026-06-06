-- Add 'instructor' to the users role enum by altering the CHECK constraint
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE public.users ADD CONSTRAINT users_role_check CHECK (role IN ('student', 'admin', 'instructor'));

-- Create course_instructors mapping table
CREATE TABLE public.course_instructors (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  instructor_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(course_id, instructor_id)
);

-- Create indexes for better performance
CREATE INDEX idx_course_instructors_course_id ON public.course_instructors(course_id);
CREATE INDEX idx_course_instructors_instructor_id ON public.course_instructors(instructor_id);

-- Enable Row Level Security
ALTER TABLE public.course_instructors ENABLE ROW LEVEL SECURITY;

-- Create policies to allow all access (since we're using custom auth)
CREATE POLICY "Allow all access to course_instructors" ON public.course_instructors FOR ALL USING (true) WITH CHECK (true);
