-- Fix RLS policies for submissions storage bucket to allow authenticated user uploads

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can upload their own submissions" ON storage.objects;
DROP POLICY IF EXISTS "Users can view their own submissions" ON storage.objects;
DROP POLICY IF EXISTS "Admins can view all submissions" ON storage.objects;

-- Create policy to allow any authenticated user to upload to submissions bucket
CREATE POLICY "Allow authenticated users to upload submissions"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'submissions' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Create policy to allow users to view their own submissions
CREATE POLICY "Allow users to view own submissions"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'submissions' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Create policy to allow public access to view all submissions (for admins)
CREATE POLICY "Allow public to view submissions"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'submissions');