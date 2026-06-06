-- Allow public uploads to the submissions bucket (fix RLS error during uploads)
DROP POLICY IF EXISTS "Public can upload to submissions" ON storage.objects;
CREATE POLICY "Public can upload to submissions"
ON storage.objects FOR INSERT
TO public
WITH CHECK (bucket_id = 'submissions');