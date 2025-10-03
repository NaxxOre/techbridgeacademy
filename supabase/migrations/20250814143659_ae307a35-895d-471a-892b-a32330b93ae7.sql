-- Create payment_settings table for admin configuration
CREATE TABLE public.payment_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  qr_code_image_url text,
  bank_account text,
  bank_name text,
  account_name text,
  instructions text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create payment_fields table for dynamic form fields
CREATE TABLE public.payment_fields (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  field_name text NOT NULL,
  field_type text NOT NULL, -- 'text', 'file', 'select', 'checkbox'
  field_label text NOT NULL,
  field_options jsonb, -- For select options
  is_required boolean NOT NULL DEFAULT false,
  field_order integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create payment_orders table for user payment submissions
CREATE TABLE public.payment_orders (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id uuid NOT NULL,
  course_title text NOT NULL,
  course_price text NOT NULL,
  student_name text NOT NULL,
  student_email text NOT NULL,
  student_phone text,
  payment_proof_url text,
  additional_data jsonb, -- For dynamic field values
  status text NOT NULL DEFAULT 'pending',
  submitted_at timestamp with time zone NOT NULL DEFAULT now(),
  reviewed_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_orders ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Allow all access to payment_settings" ON public.payment_settings FOR ALL USING (true);
CREATE POLICY "Allow all access to payment_fields" ON public.payment_fields FOR ALL USING (true);
CREATE POLICY "Allow all access to payment_orders" ON public.payment_orders FOR ALL USING (true);

-- Create storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('payment-qr-codes', 'payment-qr-codes', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('payment-proofs', 'payment-proofs', false);

-- Create storage policies for QR codes (public)
CREATE POLICY "QR codes are publicly accessible" ON storage.objects 
FOR SELECT USING (bucket_id = 'payment-qr-codes');

CREATE POLICY "Admins can upload QR codes" ON storage.objects 
FOR INSERT WITH CHECK (bucket_id = 'payment-qr-codes');

CREATE POLICY "Admins can update QR codes" ON storage.objects 
FOR UPDATE USING (bucket_id = 'payment-qr-codes');

CREATE POLICY "Admins can delete QR codes" ON storage.objects 
FOR DELETE USING (bucket_id = 'payment-qr-codes');

-- Create storage policies for payment proofs (private)
CREATE POLICY "Users can upload payment proofs" ON storage.objects 
FOR INSERT WITH CHECK (bucket_id = 'payment-proofs');

CREATE POLICY "Admins can view payment proofs" ON storage.objects 
FOR SELECT USING (bucket_id = 'payment-proofs');

CREATE POLICY "Admins can delete payment proofs" ON storage.objects 
FOR DELETE USING (bucket_id = 'payment-proofs');

-- Create trigger for updating timestamps
CREATE TRIGGER update_payment_settings_updated_at
BEFORE UPDATE ON public.payment_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();