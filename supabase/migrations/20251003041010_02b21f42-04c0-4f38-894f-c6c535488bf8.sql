-- Enable storage policies for assignment submissions
CREATE POLICY "Users can upload their own assignment files"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'assignment-submissions' 
  AND (storage.foldername(name))[1] = (auth.uid())::text
);

CREATE POLICY "Users can view their own assignment files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'assignment-submissions' 
  AND (storage.foldername(name))[1] = (auth.uid())::text
);

CREATE POLICY "Admins can view all assignment files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'assignment-submissions'
  AND EXISTS (
    SELECT 1 FROM users WHERE id::text = (auth.uid())::text AND role = 'admin'
  )
);

CREATE POLICY "Admins can download all assignment files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'assignment-submissions'
);