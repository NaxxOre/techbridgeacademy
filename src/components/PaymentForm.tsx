import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { Copy } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { notifyAdminTelegram } from '@/lib/telegramNotifications';

interface PaymentFormProps {
  isOpen: boolean;
  onClose: () => void;
  courseId: string;
  courseTitle: string;
  coursePrice: string; // e.g. "100,000 mmk"
}

interface QRCode {
  name: string;
  image_url: string;
  description?: string;
}
interface BankDetail {
  bank_name: string;
  account_name: string;
  account_number: string;
}
interface PaymentSettings {
  qr_code_image_url?: string;
  qr_codes?: QRCode[];
  banks?: BankDetail[];
  // legacy single bank (optional)
  bank_account?: string;
  bank_name?: string;
  account_name?: string;
  instructions?: string;
}
interface PaymentField {
  id: string;
  field_name: string;
  field_type: 'text' | 'file' | 'select' | 'checkbox';
  field_label: string;
  field_options?: string[];
  is_required: boolean;
  field_order: number;
}

const MAX_PAYMENT_PROOF_BYTES = 5 * 1024 * 1024;
const PAYMENT_PROOF_OPTIMIZE_THRESHOLD_BYTES = 1024 * 1024;
const PAYMENT_PROOF_MAX_DIMENSION = 1400;

const PaymentForm: React.FC<PaymentFormProps> = ({ isOpen, onClose, courseId, courseTitle, coursePrice }) => {
  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [paymentProof, setPaymentProof] = useState<File | null>(null);
  const [paymentProofPreview, setPaymentProofPreview] = useState<string>('');

  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>({});
  const [paymentFields, setPaymentFields] = useState<PaymentField[]>([]);
  const [additionalData, setAdditionalData] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStage, setSubmitStage] = useState<'idle' | 'uploading' | 'saving'>('idle');

  // Coupon state
  const [couponCode, setCouponCode] = useState('');
  const [couponInfo, setCouponInfo] = useState<null | { code: string; type: 'percent' | 'amount'; value: number }>(null);
  const [priceNumber, setPriceNumber] = useState<number>(0);
  const [finalPrice, setFinalPrice] = useState<number>(0);
  const paymentProofPreviewUrlRef = useRef<string | null>(null);

  const { user } = useAuth();
  const { toast } = useToast();

  const revokePaymentProofPreview = useCallback(() => {
    if (paymentProofPreviewUrlRef.current) {
      URL.revokeObjectURL(paymentProofPreviewUrlRef.current);
      paymentProofPreviewUrlRef.current = null;
    }
  }, []);

  const resetProofFields = useCallback(() => {
    revokePaymentProofPreview();
    setPaymentProof(null);
    setPaymentProofPreview('');
  }, [revokePaymentProofPreview]);

  const handleDialogClose = useCallback(() => {
    resetProofFields();
    setAdditionalData({});
    setCouponCode('');
    setCouponInfo(null);
    setStudentPhone('');
    setFinalPrice(priceNumber);
    setSubmitStage('idle');
    onClose();
  }, [onClose, priceNumber, resetProofFields]);

  // Helper: legacy-style row
  const Row = ({
    label,
    value,
    onCopy,
  }: { label: string; value?: string; onCopy: (t: string) => void }) => {
    if (!value) return null;
    return (
      <div className="flex items-center justify-between py-1">
        <span className="text-sm">{label}</span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm">{value}</span>
          <Button variant="ghost" size="sm" onClick={() => onCopy(value)}>
            <Copy className="w-4 h-4" />
          </Button>
        </div>
      </div>
    );
  };

  // Parse course price to number when opening
  useEffect(() => {
    if (!isOpen) return;
    const n = Number(String(coursePrice).replace(/[^\d.]/g, '')) || 0;
    setPriceNumber(n);
    setFinalPrice(n);
  }, [isOpen, coursePrice]);

  useEffect(() => {
    if (!isOpen) {
      resetProofFields();
    }
  }, [isOpen, resetProofFields]);

  useEffect(() => {
    return () => {
      revokePaymentProofPreview();
    };
  }, [revokePaymentProofPreview]);

  // Load settings/fields & prefill user
  useEffect(() => {
    if (!isOpen) return;
    loadPaymentSettings();
    loadPaymentFields();
    if (user) {
      setStudentName(user.name || '');
      setStudentEmail(user.email || '');
    }
  }, [isOpen, user]);

  const loadPaymentSettings = async () => {
    const { data, error } = await supabase
      .from('payment_settings')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) {
      console.error('loadPaymentSettings:', error);
      return;
    }
    if (data) {
      setPaymentSettings({
        ...data,
        qr_codes: Array.isArray(data.qr_codes) ? (data.qr_codes as QRCode[]) : [],
        banks: Array.isArray(data.banks) ? (data.banks as BankDetail[]) : [],
      });
    }
  };

  const loadPaymentFields = async () => {
    const { data, error } = await supabase
      .from('payment_fields')
      .select('*')
      .order('field_order', { ascending: true });
    if (error) {
      console.error('loadPaymentFields:', error);
      return;
    }
    setPaymentFields((data as PaymentField[]) || []);
  };

  const optimizePaymentProof = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') {
      return file;
    }

    if (file.size <= PAYMENT_PROOF_OPTIMIZE_THRESHOLD_BYTES) {
      return file;
    }

    const sourceUrl = URL.createObjectURL(file);

    try {
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Failed to load payment proof image.'));
        img.src = sourceUrl;
      });

      const width = image.naturalWidth || image.width;
      const height = image.naturalHeight || image.height;
      const largestSide = Math.max(width, height);
      const scale = largestSide > PAYMENT_PROOF_MAX_DIMENSION ? PAYMENT_PROOF_MAX_DIMENSION / largestSide : 1;

      if (scale === 1 && file.size <= MAX_PAYMENT_PROOF_BYTES) {
        return file;
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));

      const context = canvas.getContext('2d');
      if (!context) {
        return file;
      }

      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, 'image/jpeg', 0.82);
      });

      if (!blob || blob.size >= file.size) {
        return file;
      }

      const optimizedName = `${file.name.replace(/\.[^.]+$/, '') || 'payment-proof'}.jpg`;
      return new File([blob], optimizedName, {
        type: 'image/jpeg',
        lastModified: Date.now(),
      });
    } catch (error) {
      console.warn('Failed to optimize payment proof image:', error);
      return file;
    } finally {
      URL.revokeObjectURL(sourceUrl);
    }
  }, []);

  const handlePaymentProofChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const optimizedFile = await optimizePaymentProof(file);

      if (optimizedFile.size > MAX_PAYMENT_PROOF_BYTES) {
        resetProofFields();
        event.target.value = '';
        toast({
          title: 'Image too large',
          description: 'Payment proof must be 5 MB or smaller.',
          variant: 'destructive',
        });
        return;
      }

      revokePaymentProofPreview();

      const previewUrl = URL.createObjectURL(optimizedFile);
      paymentProofPreviewUrlRef.current = previewUrl;
      setPaymentProof(optimizedFile);
      setPaymentProofPreview(previewUrl);

      if (optimizedFile !== file) {
        toast({
          title: 'Image optimized',
          description: 'Your payment proof was resized for faster upload.',
        });
      }
    }
  };

  const handleAdditionalFileChange = (fieldName: string, file: File | null) => {
    setAdditionalData(prev => ({ ...prev, [fieldName]: file }));
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: 'Copied!', description: 'Copied to clipboard.' });
  };

  const formatMMK = (n: number) => `${Intl.NumberFormat('en-US').format(Math.max(0, Math.round(n)))} mmk`;

  const computeFinal = (base: number, c?: { type: 'percent' | 'amount'; value: number } | null) => {
    if (!c) return base;
    if (c.type === 'percent') {
      const pct = Math.max(0, Math.min(100, c.value));
      return base * (1 - pct / 100);
    }
    return Math.max(0, base - c.value);
  };

  const applyCoupon = async () => {
    if (!couponCode.trim()) {
      setCouponInfo(null);
      setFinalPrice(priceNumber);
      return;
    }
    const codeUpper = couponCode.trim().toUpperCase();

    const { data, error } = await supabase
      .from('coupons')
      .select('*')
      .eq('code', codeUpper)
      .eq('active', true)
      .maybeSingle();

    if (error || !data) {
      setCouponInfo(null);
      setFinalPrice(priceNumber);
      toast({ title: 'Invalid coupon', description: 'Coupon not found or inactive.', variant: 'destructive' });
      return;
    }

    const now = new Date();
    if (data.valid_from && new Date(data.valid_from) > now) {
      toast({ title: 'Not started', description: 'This coupon is not active yet.', variant: 'destructive' });
      setCouponInfo(null); setFinalPrice(priceNumber); return;
    }
    if (data.valid_to && new Date(data.valid_to) < now) {
      toast({ title: 'Expired', description: 'This coupon has expired.', variant: 'destructive' });
      setCouponInfo(null); setFinalPrice(priceNumber); return;
    }
    if (data.max_uses !== null && data.max_uses !== undefined && data.used_count >= data.max_uses) {
      toast({ title: 'Limit reached', description: 'This coupon has been fully used.', variant: 'destructive' });
      setCouponInfo(null); setFinalPrice(priceNumber); return;
    }
    if (data.scope === 'course' && data.course_id && data.course_id !== courseId) {
      toast({ title: 'Wrong course', description: 'This coupon is for a different course.', variant: 'destructive' });
      setCouponInfo(null); setFinalPrice(priceNumber); return;
    }

    const applied = { code: data.code, type: data.type as 'percent' | 'amount', value: Number(data.value) };
    setCouponInfo(applied);
    setFinalPrice(computeFinal(priceNumber, applied));
    toast({ title: 'Coupon applied', description: `New total: ${formatMMK(computeFinal(priceNumber, applied))}` });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!studentName || !studentEmail || !paymentProof) {
      toast({
        title: 'Missing Information',
        description: 'Please fill all required fields and upload payment proof.',
        variant: 'destructive'
      });
      return;
    }

    for (const field of paymentFields) {
      if (field.is_required && !additionalData[field.field_name]) {
        toast({
          title: 'Missing Information',
          description: `Please fill the required field: ${field.field_label}`,
          variant: 'destructive'
        });
        return;
      }
    }

    setIsSubmitting(true);
    setSubmitStage('uploading');

    try {
      // Upload proof
      const fileExt = paymentProof.name.split('.').pop();
      const fileName = `payment-proof-${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from('payment-proofs').upload(fileName, paymentProof);
      if (uploadError) {
        console.error('uploadError:', uploadError);
        toast({ title: 'Upload Error', description: 'Failed to upload payment proof.', variant: 'destructive' });
        return;
      }
      const { data: urlData } = supabase.storage.from('payment-proofs').getPublicUrl(fileName);

      const processedEntries = await Promise.all(
        Object.entries(additionalData).map(async ([key, value]) => {
          if (value instanceof File) {
            const ext2 = value.name.split('.').pop();
            const fn = `additional-${key}-${Date.now()}.${ext2}`;
            const { error: up2 } = await supabase.storage.from('payment-proofs').upload(fn, value);
            if (up2) return [key, 'Upload failed'] as const;
            return [key, supabase.storage.from('payment-proofs').getPublicUrl(fn).data.publicUrl] as const;
          }

          return [key, value] as const;
        })
      );
      const processed: Record<string, any> = Object.fromEntries(processedEntries);

      setSubmitStage('saving');

      // Insert order (save coupon + final)
      const { data: orderData, error: orderErr } = await supabase
        .from('payment_orders')
        .insert([{
          course_id: courseId,
          course_title: courseTitle,
          course_price: coursePrice,
          student_name: studentName,
          student_email: studentEmail,
          student_phone: studentPhone,
          payment_proof_url: urlData.publicUrl,
          payment_proof_path: fileName,
          additional_data: {
            ...processed,
            coupon_code: couponInfo?.code || null,
            final_price: finalPrice,
          },
          // If you added physical columns in payment_orders, these will fill them too.
          coupon_code: couponInfo?.code || null,
          final_price: finalPrice,
          status: 'pending',
        }])
        .select('id')
        .single();

      if (orderErr) {
        console.error('orderErr:', orderErr);
        toast({ title: 'Submission Error', description: 'Failed to submit payment order.', variant: 'destructive' });
        return;
      }

      void (async () => {
        const { error: enrollmentError } = await supabase.from('enrollment_requests').insert([{
          user_id: user?.id || crypto.randomUUID(),
          course_id: courseId,
          course_title: courseTitle,
          user_name: studentName,
          user_email: studentEmail,
          status: 'pending',
        }]);

        if (enrollmentError) {
          console.error('enrollmentRequestError:', enrollmentError);
        }
      })();

      if (orderData?.id) {
        void notifyAdminTelegram({
          type: 'payment_order_created',
          orderId: orderData.id,
        });
      }

      toast({ title: 'Payment Submitted', description: 'Your payment has been submitted for review.' });
      handleDialogClose();
    } catch (error) {
      console.error(error);
      toast({ title: 'Submission Error', description: 'Failed to submit payment. Please try again.', variant: 'destructive' });
    } finally {
      setSubmitStage('idle');
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) {
          handleDialogClose();
        }
      }}
    >
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Payment for {courseTitle}</DialogTitle></DialogHeader>

        <div className="space-y-6">
          {/* Course info */}
          <div className="bg-muted p-4 rounded-lg">
            <h3 className="font-semibold text-lg">{courseTitle}</h3>
            <p className="text-xl font-bold text-primary">{coursePrice}</p>
          </div>

          {/* Instructions */}
          {paymentSettings.instructions && (
            <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg">
              <h4 className="font-medium mb-2">Payment Instructions</h4>
              <p className="text-sm whitespace-pre-wrap">{paymentSettings.instructions}</p>
            </div>
          )}

          {/* Single (legacy) QR */}
          {paymentSettings.qr_code_image_url && (
            <div className="text-center">
              <h4 className="font-medium mb-2">Scan QR Code to Pay</h4>
              <img
                src={paymentSettings.qr_code_image_url}
                alt="Payment QR Code"
                className="mx-auto max-w-[320px] w-full border rounded-lg"
              />
            </div>
          )}

          {/* Multiple QR — fixed size & responsive */}
          {paymentSettings.qr_codes && paymentSettings.qr_codes.length > 0 && (
            <div className="space-y-4">
              <h4 className="font-medium text-center">Choose Payment Method</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {paymentSettings.qr_codes.map((qr, i) => (
                  <div key={i} className="p-4 border rounded-lg text-center">
                    <div className="mb-2">
                      <div className="font-medium">{qr.name}</div>
                      {qr.description && (
                        <div className="text-sm text-muted-foreground">{qr.description}</div>
                      )}
                    </div>
                    <div className="mx-auto w-full max-w-[320px] aspect-square">
                      <img
                        src={qr.image_url}
                        alt={qr.name}
                        className="w-full h-full object-contain border rounded"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Multiple Banks — styled like legacy */}
          {paymentSettings.banks && paymentSettings.banks.length > 0 && (
            <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg">
              <h4 className="font-medium mb-3">Bank Transfer Details</h4>

              <div className="space-y-3">
                {paymentSettings.banks.map((b, i) => (
                  <div key={`${b.bank_name}-${i}`} className="rounded-md border bg-muted/40 p-3">
                    <div className="font-medium mb-1">{b.bank_name}</div>
                    <Row label="Account Name:" value={b.account_name} onCopy={copyToClipboard} />
                    <Row label="Account No:" value={b.account_number} onCopy={copyToClipboard} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Legacy bank (if present) */}
          {(paymentSettings.bank_name || paymentSettings.account_name || paymentSettings.bank_account) && (
            <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg">
              <h4 className="font-medium mb-3">Bank Transfer (Legacy)</h4>
              <div className="space-y-2">
                <Row label="Bank:" value={paymentSettings.bank_name} onCopy={copyToClipboard} />
                <Row label="Account Name:" value={paymentSettings.account_name} onCopy={copyToClipboard} />
                <Row label="Account Number:" value={paymentSettings.bank_account} onCopy={copyToClipboard} />
              </div>
            </div>
          )}

          {/* Coupon + totals */}
          <div className="rounded-lg border p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:gap-3">
              <div className="flex-1">
                <Label htmlFor="coupon">Coupon Code</Label>
                <Input
                  id="coupon"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="Enter code (optional)"
                />
              </div>
              <Button type="button" onClick={applyCoupon} className="md:w-40">Apply</Button>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-muted rounded-md p-3">
                <div className="text-xs text-muted-foreground">Course Price</div>
                <div className="text-lg font-semibold">{formatMMK(priceNumber)}</div>
              </div>
              <div className="bg-muted rounded-md p-3">
                <div className="text-xs text-muted-foreground">Discount</div>
                <div className="text-lg font-semibold">
                  {couponInfo
                    ? (couponInfo.type === 'percent' ? `-${couponInfo.value}%` : `-${formatMMK(couponInfo.value)}`)
                    : '—'}
                </div>
              </div>
              <div className="bg-green-50 dark:bg-green-900/30 rounded-md p-3">
                <div className="text-xs text-muted-foreground">Total</div>
                <div className="text-xl font-bold text-green-700 dark:text-green-200">
                  {formatMMK(finalPrice)}
                </div>
              </div>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="student-name">Full Name *</Label>
              <Input id="student-name" value={studentName} onChange={e => setStudentName(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="student-email">Email Address *</Label>
              <Input id="student-email" type="email" value={studentEmail} onChange={e => setStudentEmail(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="student-phone">Phone Number</Label>
              <Input id="student-phone" value={studentPhone} onChange={e => setStudentPhone(e.target.value)} />
            </div>

            {/* Dynamic custom fields */}
            {paymentFields.map((field) => (
              <div key={field.id}>
                <Label htmlFor={field.field_name}>
                  {field.field_label} {field.is_required && '*'}
                </Label>
                {field.field_type === 'text' && (
                  <Input
                    id={field.field_name}
                    value={additionalData[field.field_name] || ''}
                    onChange={(e) => setAdditionalData(prev => ({ ...prev, [field.field_name]: e.target.value }))}
                    required={field.is_required}
                  />
                )}
                {field.field_type === 'file' && (
                  <Input
                    id={field.field_name}
                    type="file"
                    onChange={(e) => handleAdditionalFileChange(field.field_name, e.target.files?.[0] || null)}
                    required={field.is_required}
                  />
                )}
                {field.field_type === 'select' && field.field_options && (
                  <Select
                    value={additionalData[field.field_name] || ''}
                    onValueChange={(value) => setAdditionalData(prev => ({ ...prev, [field.field_name]: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={`Select ${field.field_label.toLowerCase()}`} />
                    </SelectTrigger>
                    <SelectContent>
                      {field.field_options.map((option) => (
                        <SelectItem key={option} value={option}>{option}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {field.field_type === 'checkbox' && (
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id={field.field_name}
                      checked={!!additionalData[field.field_name]}
                      onCheckedChange={(checked) => setAdditionalData(prev => ({ ...prev, [field.field_name]: !!checked }))}
                      required={field.is_required}
                    />
                    <Label htmlFor={field.field_name}>{field.field_label}</Label>
                  </div>
                )}
              </div>
            ))}

            <div>
              <Label htmlFor="payment-proof">Payment Proof *</Label>
              <Input id="payment-proof" type="file" accept="image/*" onChange={handlePaymentProofChange} required />
              <p className="text-xs text-muted-foreground mt-1">Max image size: 5 MB.</p>
              {paymentProofPreview && (
                <div className="mt-2">
                  <img src={paymentProofPreview} alt="Payment Proof Preview" className="max-w-xs border rounded-lg" />
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-4">
              <Button type="button" variant="outline" className="flex-1" onClick={handleDialogClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={isSubmitting}>
                {submitStage === 'uploading'
                  ? 'Uploading Proof...'
                  : submitStage === 'saving'
                    ? 'Processing Payment...'
                    : 'Submit Payment'}
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PaymentForm;
