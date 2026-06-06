-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Users can upload their own assignment files" ON storage.objects;
DROP POLICY IF EXISTS "Users can view their own assignment files" ON storage.objects;
DROP POLICY IF EXISTS "Admins can view all assignment files" ON storage.objects;
DROP POLICY IF EXISTS "Admins can download all assignment files" ON storage.objects;

-- Create permissive policies that work with custom auth (no Supabase Auth required)
CREATE POLICY "Allow public uploads to assignment-submissions"
ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'assignment-submissions');

CREATE POLICY "Allow public access to assignment-submissions"
ON storage.objects
FOR SELECT
USING (bucket_id = 'assignment-submissions');

CREATE POLICY "Allow public updates to assignment-submissions"
ON storage.objects
FOR UPDATE
USING (bucket_id = 'assignment-submissions');

CREATE POLICY "Allow public deletes from assignment-submissions"
ON storage.objects
FOR DELETE
USING (bucket_id = 'assignment-submissions');