-- Fix payment-proofs bucket to be public so payment proof images can be viewed
UPDATE storage.buckets 
SET public = true 
WHERE id = 'payment-proofs';

-- Add multiple QR codes support to payment_settings
ALTER TABLE payment_settings 
ADD COLUMN qr_codes jsonb DEFAULT '[]'::jsonb;

-- Add comment explaining the structure
COMMENT ON COLUMN payment_settings.qr_codes IS 'Array of QR code objects with fields: {name: string, image_url: string, description?: string}';

-- Fix foreign key constraint issue in enrollment_requests by removing the foreign key constraint
-- We'll handle user management through the users table we have in the public schema
ALTER TABLE enrollment_requests 
DROP CONSTRAINT IF EXISTS enrollment_requests_user_id_fkey;