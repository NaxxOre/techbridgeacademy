import React, { useState, useEffect } from 'react';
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

// Interface definitions
interface PaymentFormProps {
  isOpen: boolean;
  onClose: () => void;
  courseId: string;
  courseTitle: string;
  coursePrice: string;
}

interface QRCode {
  name: string;
  image_url: string;
  description?: string;
}

interface PaymentSettings {
  qr_code_image_url?: string;
  qr_codes?: QRCode[];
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
  const { user } = useAuth();
  const { toast } = useToast();

  // Load payment settings and user data
  useEffect(() => {
    if (isOpen) {
      loadPaymentSettings();
      loadPaymentFields();

      // Pre-fill user information if available
      if (user) {
        setStudentName(user.name || '');
        setStudentEmail(user.email || '');
      }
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
      console.error('Error loading payment settings:', error);
      return;
    }

    if (data) {
      const settings: PaymentSettings = {
        ...data,
        qr_codes: Array.isArray(data.qr_codes) ? (data.qr_codes as unknown as QRCode[]) : []
      };
      setPaymentSettings(settings);
    }
  };

  const loadPaymentFields = async () => {
    const { data, error } = await supabase
      .from('payment_fields')
      .select('*')
      .order('field_order', { ascending: true });

    if (error) {
      console.error('Error loading payment fields:', error);
      return;
    }

    setPaymentFields((data as PaymentField[]) || []);
  };

  // Handle payment proof file selection
  const handlePaymentProofChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setPaymentProof(file);
      
      // Create preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setPaymentProofPreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle additional file uploads
  const handleAdditionalFileChange = (fieldName: string, file: File | null) => {
    setAdditionalData(prev => ({
      ...prev,
      [fieldName]: file
    }));
  };

  // Copy bank account details to clipboard
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied!",
      description: "Bank details copied to clipboard.",
    });
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate required fields
    if (!studentName || !studentEmail || !paymentProof) {
      toast({
        title: "Missing Information",
        description: "Please fill all required fields and upload payment proof.",
        variant: "destructive",
      });
      return;
    }

    // Validate additional required fields
    for (const field of paymentFields) {
      if (field.is_required && !additionalData[field.field_name]) {
        toast({
          title: "Missing Information",
          description: `Please fill the required field: ${field.field_label}`,
          variant: "destructive",
        });
        return;
      }
    }

    setIsSubmitting(true);

    try {
      // Upload payment proof
      const fileExt = paymentProof.name.split('.').pop();
      const fileName = `payment-proof-${Date.now()}.${fileExt}`;
      
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('payment-proofs')
        .upload(fileName, paymentProof);

      if (uploadError) {
        console.error('Error uploading payment proof:', uploadError);
        toast({
          title: "Upload Error",
          description: "Failed to upload payment proof.",
          variant: "destructive",
        });
        return;
      }

      const { data: urlData } = supabase.storage
        .from('payment-proofs')
        .getPublicUrl(fileName);

      // Process additional files
      const processedAdditionalData: Record<string, any> = {};
      for (const [key, value] of Object.entries(additionalData)) {
        if (value instanceof File) {
          // Upload file
          const fileExt = value.name.split('.').pop();
          const fileName = `additional-${key}-${Date.now()}.${fileExt}`;
          
          const { data: fileUploadData, error: fileUploadError } = await supabase.storage
            .from('payment-proofs')
            .upload(fileName, value);

          if (fileUploadError) {
            console.error('Error uploading additional file:', fileUploadError);
            processedAdditionalData[key] = 'Upload failed';
          } else {
            const { data: fileUrlData } = supabase.storage
              .from('payment-proofs')
              .getPublicUrl(fileName);
            processedAdditionalData[key] = fileUrlData.publicUrl;
          }
        } else {
          processedAdditionalData[key] = value;
        }
      }

      // Create payment order in Supabase
      const { error: orderError } = await supabase
        .from('payment_orders')
        .insert([{
          course_id: courseId,
          course_title: courseTitle,
          course_price: coursePrice,
          student_name: studentName,
          student_email: studentEmail,
          student_phone: studentPhone,
          payment_proof_url: urlData.publicUrl,
          additional_data: processedAdditionalData,
          status: 'pending'
        }]);

      if (orderError) {
        console.error('Error creating payment order:', orderError);
        toast({
          title: "Submission Error",
          description: "Failed to submit payment order.",
          variant: "destructive",
        });
        return;
      }

      // Request enrollment
      const { error: enrollmentError } = await supabase
        .from('enrollment_requests')
        .insert([{
          user_id: user?.id || crypto.randomUUID(),
          course_id: courseId,
          course_title: courseTitle,
          user_name: studentName,
          user_email: studentEmail,
          status: 'pending'
        }]);

      if (enrollmentError) {
        console.error('Error creating enrollment request:', enrollmentError);
      }

      toast({
        title: "Payment Submitted",
        description: "Your payment has been submitted for review. You will be notified once it's approved.",
      });

      // Reset form
      setStudentName('');
      setStudentEmail('');
      setStudentPhone('');
      setPaymentProof(null);
      setPaymentProofPreview('');
      setAdditionalData({});
      
      // Add a small delay to show "Payment Under Review" state
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (error) {
      console.error('Error submitting payment:', error);
      toast({
        title: "Submission Error",
        description: "Failed to submit payment. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Payment for {courseTitle}</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Course Information */}
          <div className="bg-muted p-4 rounded-lg">
            <h3 className="font-semibold text-lg">{courseTitle}</h3>
            <p className="text-xl font-bold text-primary">{coursePrice}</p>
          </div>

          {/* Payment Instructions */}
          {paymentSettings.instructions && (
            <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg">
              <h4 className="font-medium mb-2">Payment Instructions:</h4>
              <p className="text-sm whitespace-pre-wrap">{paymentSettings.instructions}</p>
            </div>
          )}

          {/* QR Codes */}
          {paymentSettings.qr_code_image_url && (
            <div className="text-center">
              <h4 className="font-medium mb-2">Scan QR Code to Pay:</h4>
              <img
                src={paymentSettings.qr_code_image_url}
                alt="Payment QR Code"
                className="mx-auto max-w-xs border rounded-lg"
              />
            </div>
          )}

          {/* Multiple QR Codes */}
          {paymentSettings.qr_codes && paymentSettings.qr_codes.length > 0 && (
            <div className="space-y-4">
              <h4 className="font-medium text-center">Choose Payment Method:</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {paymentSettings.qr_codes.map((qr, index) => (
                  <div key={index} className="text-center p-4 border rounded-lg">
                    <h5 className="font-medium mb-2">{qr.name}</h5>
                    {qr.description && (
                      <p className="text-sm text-muted-foreground mb-2">{qr.description}</p>
                    )}
                    <img
                      src={qr.image_url}
                      alt={qr.name}
                      className="mx-auto max-w-xs border rounded-lg"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bank Details */}
          {(paymentSettings.bank_account || paymentSettings.bank_name || paymentSettings.account_name) && (
            <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg">
              <h4 className="font-medium mb-3">Bank Transfer Details:</h4>
              <div className="space-y-2">
                {paymentSettings.bank_name && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Bank Name:</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm">{paymentSettings.bank_name}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(paymentSettings.bank_name!)}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                )}
                {paymentSettings.account_name && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Account Name:</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm">{paymentSettings.account_name}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(paymentSettings.account_name!)}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                )}
                {paymentSettings.bank_account && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Account Number:</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm">{paymentSettings.bank_account}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(paymentSettings.bank_account!)}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Student Information Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="student-name">Full Name *</Label>
              <Input
                id="student-name"
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Enter your full name"
                required
              />
            </div>

            <div>
              <Label htmlFor="student-email">Email Address *</Label>
              <Input
                id="student-email"
                type="email"
                value={studentEmail}
                onChange={(e) => setStudentEmail(e.target.value)}
                placeholder="Enter your email"
                required
              />
            </div>

            <div>
              <Label htmlFor="student-phone">Phone Number</Label>
              <Input
                id="student-phone"
                type="tel"
                value={studentPhone}
                onChange={(e) => setStudentPhone(e.target.value)}
                placeholder="Enter your phone number"
              />
            </div>

            {/* Dynamic Fields */}
            {paymentFields.map((field) => (
              <div key={field.id}>
                <Label htmlFor={field.field_name}>
                  {field.field_label} {field.is_required && '*'}
                </Label>
                {field.field_type === 'text' && (
                  <Input
                    id={field.field_name}
                    type="text"
                    value={additionalData[field.field_name] || ''}
                    onChange={(e) => setAdditionalData(prev => ({
                      ...prev,
                      [field.field_name]: e.target.value
                    }))}
                    placeholder={`Enter ${field.field_label.toLowerCase()}`}
                    required={field.is_required}
                  />
                )}
                {field.field_type === 'file' && (
                  <Input
                    id={field.field_name}
                    type="file"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      handleAdditionalFileChange(field.field_name, file || null);
                    }}
                    required={field.is_required}
                  />
                )}
                {field.field_type === 'select' && field.field_options && (
                  <Select
                    value={additionalData[field.field_name] || ''}
                    onValueChange={(value) => setAdditionalData(prev => ({
                      ...prev,
                      [field.field_name]: value
                    }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={`Select ${field.field_label.toLowerCase()}`} />
                    </SelectTrigger>
                    <SelectContent>
                      {field.field_options.map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {field.field_type === 'checkbox' && (
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id={field.field_name}
                      checked={additionalData[field.field_name] || false}
                      onCheckedChange={(checked) => setAdditionalData(prev => ({
                        ...prev,
                        [field.field_name]: checked
                      }))}
                      required={field.is_required}
                    />
                    <Label htmlFor={field.field_name}>{field.field_label}</Label>
                  </div>
                )}
              </div>
            ))}

            <div>
              <Label htmlFor="payment-proof">Payment Proof *</Label>
              <Input
                id="payment-proof"
                type="file"
                accept="image/*"
                onChange={handlePaymentProofChange}
                required
              />
              {paymentProofPreview && (
                <div className="mt-2">
                  <img
                    src={paymentProofPreview}
                    alt="Payment Proof Preview"
                    className="max-w-xs border rounded-lg"
                  />
                </div>
              )}
            </div>

            <div className="flex space-x-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="flex-1"
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    {isSubmitting ? "Payment Under Review..." : "Submit Payment"}
                  </>
                ) : (
                  "Submit Payment"
                )}
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PaymentForm;