-- Create missing enrollment records for approved enrollment requests
INSERT INTO public.enrollments (user_id, course_id, status)
SELECT DISTINCT er.user_id, er.course_id, 'active'::text
FROM public.enrollment_requests er
LEFT JOIN public.enrollments e ON er.user_id = e.user_id AND er.course_id = e.course_id
WHERE er.status = 'approved' AND e.id IS NULL;