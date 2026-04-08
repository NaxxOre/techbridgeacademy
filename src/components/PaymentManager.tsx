import React, { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import {
  Calendar, DollarSign, Users, CheckCircle, XCircle, Eye, Plus, Trash2, Upload,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { notifyAdminTelegram } from '@/lib/telegramNotifications';

/** ---------- Types ---------- */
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
  id?: string;
  /** Legacy single QR image */
  qr_code_image_url?: string;
  /** Multiple QR codes */
  qr_codes?: QRCode[];
  /** Legacy single bank */
  bank_account?: string;
  bank_name?: string;
  account_name?: string;
  /** Multiple banks */
  banks?: BankDetail[];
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

interface PaymentOrder {
  id: string;
  course_id: string;
  course_title: string;
  course_price: string;
  student_name: string;
  student_email: string;
  student_phone?: string;
  payment_proof_url?: string;
  payment_proof_path?: string;
  payment_proof_deleted_at?: string | null;
  additional_data?: Record<string, any>;
  status: 'pending' | 'approved' | 'rejected';
  submitted_at: string;
  reviewed_at?: string;
}

const derivePaymentProofPath = (order: PaymentOrder) => {
  if (order.payment_proof_path) return order.payment_proof_path;
  if (!order.payment_proof_url) return null;

  const match = order.payment_proof_url.match(/payment-proofs\/([^?]+)/i);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
};

/** Coupons */
type CouponType = 'percent' | 'amount';
type CouponScope = 'global' | 'course';
interface CouponRow {
  id: string;
  code: string;
  type: CouponType;
  value: number;
  scope: CouponScope;
  course_id?: string | null;
  active: boolean;
  max_uses?: number | null;
  used_count: number;
  valid_from?: string | null;
  valid_to?: string | null;
  created_at: string;
}
interface AdminCourse { id: string; title: string; }

/** ---------- Component ---------- */
const PaymentManager: React.FC = () => {
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>({});
  const [paymentOrders, setPaymentOrders] = useState<PaymentOrder[]>([]);
  const [paymentFields, setPaymentFields] = useState<PaymentField[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<PaymentOrder | null>(null);
  const [showOrderDetails, setShowOrderDetails] = useState(false);
  const [newField, setNewField] = useState<Partial<PaymentField>>({
    field_type: 'text',
    is_required: false,
    field_order: 0,
  });

  /** New QR state */
  const [newQRCode, setNewQRCode] = useState<{ name: string; description: string }>({ name: '', description: '' });
  const [qrTempFile, setQrTempFile] = useState<File | null>(null);
  const [isUploadingQR, setIsUploadingQR] = useState(false);
  const qrFileInputRef = useRef<HTMLInputElement>(null);

  /** New Bank state */
  const [bankDraft, setBankDraft] = useState<BankDetail>({
    bank_name: '',
    account_name: '',
    account_number: '',
  });

  /** Coupons state */
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [coursesForCoupons, setCoursesForCoupons] = useState<AdminCourse[]>([]);
  const [newCoupon, setNewCoupon] = useState<{
    code: string;
    type: CouponType;
    value: number | '';
    scope: CouponScope;
    course_id: string | '';
    max_uses: number | '';
    valid_from: string | '';
    valid_to: string | '';
  }>({
    code: '',
    type: 'percent',
    value: '',
    scope: 'global',
    course_id: '',
    max_uses: '',
    valid_from: '',
    valid_to: '',
  });

  const { toast } = useToast();

  /** ---------- Load ---------- */
  useEffect(() => {
    loadPaymentSettings();
    loadPaymentOrders();
    loadPaymentFields();
    loadCoupons();
    loadCoursesForCoupons();

    const channel = supabase
      .channel('payment-orders-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payment_orders' }, () => loadPaymentOrders())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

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
      const settings: PaymentSettings = {
        ...data,
        qr_codes: Array.isArray(data.qr_codes) ? (data.qr_codes as QRCode[]) : [],
        banks: Array.isArray(data.banks) ? (data.banks as BankDetail[]) : [],
      };
      setPaymentSettings(settings);
    }
  };

  const loadPaymentOrders = async () => {
    const { data, error } = await supabase
      .from('payment_orders')
      .select('*')
      .order('submitted_at', { ascending: false });

    if (error) {
      console.error('loadPaymentOrders:', error);
      return;
    }
    setPaymentOrders((data as PaymentOrder[]) || []);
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

  /** Coupons loaders & actions */
  const loadCoupons = async () => {
    const { data, error } = await supabase
      .from('coupons')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      console.error('loadCoupons:', error);
      return;
    }
    setCoupons((data || []) as CouponRow[]);
  };

  const loadCoursesForCoupons = async () => {
    const { data, error } = await supabase
      .from('courses')
      .select('id, title')
      .order('title', { ascending: true });
    if (error) {
      console.error('loadCoursesForCoupons:', error);
      return;
    }
    setCoursesForCoupons((data as any[])?.map(d => ({ id: d.id, title: d.title })) || []);
  };

  const addCoupon = async () => {
    if (!newCoupon.code || !newCoupon.value) {
      toast({ title: 'Missing info', description: 'Coupon code and value are required.', variant: 'destructive' });
      return;
    }
    if (newCoupon.scope === 'course' && !newCoupon.course_id) {
      toast({ title: 'Missing course', description: 'Select a course for course-specific coupons.', variant: 'destructive' });
      return;
    }

    const payload: any = {
      code: newCoupon.code.trim().toUpperCase(),
      type: newCoupon.type,
      value: Number(newCoupon.value),
      scope: newCoupon.scope,
      course_id: newCoupon.scope === 'course' ? newCoupon.course_id : null,
      max_uses: newCoupon.max_uses === '' ? null : Number(newCoupon.max_uses),
      valid_from: newCoupon.valid_from || null,
      valid_to: newCoupon.valid_to || null,
      active: true,
    };

    const { error } = await supabase.from('coupons').insert([payload]);
    if (error) {
      console.error('addCoupon:', error);
      toast({ title: 'Add Error', description: 'Could not add coupon.', variant: 'destructive' });
      return;
    }
    toast({ title: 'Coupon added' });
    setNewCoupon({ code: '', type: 'percent', value: '', scope: 'global', course_id: '', max_uses: '', valid_from: '', valid_to: '' });
    loadCoupons();
  };

  const deleteCoupon = async (id: string) => {
    const { error } = await supabase.from('coupons').delete().eq('id', id);
    if (error) {
      console.error('deleteCoupon:', error);
      toast({ title: 'Delete Error', description: 'Could not delete coupon.', variant: 'destructive' });
      return;
    }
    toast({ title: 'Coupon deleted' });
    loadCoupons();
  };

  const toggleCoupon = async (id: string, active: boolean) => {
    const { error } = await supabase.from('coupons').update({ active }).eq('id', id);
    if (error) {
      console.error('toggleCoupon:', error);
      toast({ title: 'Update Error', description: 'Could not update coupon.', variant: 'destructive' });
      return;
    }
    loadCoupons();
  };

  /** ---------- Legacy single QR upload ---------- */
  const handleQRCodeUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `qr-code-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('payment-qr-codes')
        .upload(fileName, file);

      if (uploadError) {
        console.error(uploadError);
        toast({ title: 'Upload Error', description: 'Failed to upload QR image.', variant: 'destructive' });
        return;
      }

      const { data: urlData } = supabase.storage.from('payment-qr-codes').getPublicUrl(fileName);
      setPaymentSettings(prev => ({ ...prev, qr_code_image_url: urlData.publicUrl }));
      toast({ title: 'QR uploaded', description: 'Legacy QR image updated.' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Upload Error', description: 'Unexpected error uploading QR.', variant: 'destructive' });
    }
  };

  /** ---------- Multi QR: pick file then Add ---------- */
  const handleMultipleQRCodePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setQrTempFile(file);
  };

  const handleAddQRCode = async () => {
    if (!newQRCode.name.trim()) {
      toast({ title: 'Missing Name', description: 'Please enter a QR code name.', variant: 'destructive' });
      return;
    }
    if (!qrTempFile) {
      toast({ title: 'No Image', description: 'Please choose a QR image first.', variant: 'destructive' });
      return;
    }

    try {
      setIsUploadingQR(true);
      const ext = qrTempFile.name.split('.').pop();
      const fileName = `qr-code-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('payment-qr-codes')
        .upload(fileName, qrTempFile);

      if (uploadError) {
        console.error(uploadError);
        toast({ title: 'Upload Error', description: 'Failed to upload QR image.', variant: 'destructive' });
        return;
      }

      const { data: urlData } = supabase.storage.from('payment-qr-codes').getPublicUrl(fileName);

      const qr: QRCode = {
        name: newQRCode.name.trim(),
        image_url: urlData.publicUrl,
        description: newQRCode.description?.trim() || undefined,
      };

      setPaymentSettings(prev => ({ ...prev, qr_codes: [...(prev.qr_codes || []), qr] }));

      // reset
      setNewQRCode({ name: '', description: '' });
      setQrTempFile(null);
      if (qrFileInputRef.current) qrFileInputRef.current.value = '';

      toast({ title: 'QR Code Added', description: 'QR has been added to the list.' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Error', description: 'Unexpected error adding QR.', variant: 'destructive' });
    } finally {
      setIsUploadingQR(false);
    }
  };

  const removeQRCode = (index: number) => {
    setPaymentSettings(prev => ({
      ...prev,
      qr_codes: (prev.qr_codes || []).filter((_, i) => i !== index),
    }));
  };

  /** ---------- Banks (multiple) ---------- */
  const addBank = () => {
    if (!bankDraft.bank_name.trim() || !bankDraft.account_name.trim() || !bankDraft.account_number.trim()) {
      toast({ title: 'Missing Info', description: 'Please fill all bank fields.', variant: 'destructive' });
      return;
    }
    setPaymentSettings(prev => ({
      ...prev,
      banks: [...(prev.banks || []), { ...bankDraft }],
    }));
    setBankDraft({ bank_name: '', account_name: '', account_number: '' });
    toast({ title: 'Bank Added', description: 'Bank details added.' });
  };

  const removeBank = (idx: number) => {
    setPaymentSettings(prev => ({
      ...prev,
      banks: (prev.banks || []).filter((_, i) => i !== idx),
    }));
  };

  /** ---------- Save settings ---------- */
  const savePaymentSettings = async () => {
    try {
      const toSave = {
        instructions: paymentSettings.instructions ?? null,
        qr_code_image_url: paymentSettings.qr_code_image_url ?? null,
        qr_codes: Array.isArray(paymentSettings.qr_codes) ? paymentSettings.qr_codes : [],
        banks: Array.isArray(paymentSettings.banks) ? paymentSettings.banks : [],
        bank_name: paymentSettings.bank_name ?? null,
        account_name: paymentSettings.account_name ?? null,
        bank_account: paymentSettings.bank_account ?? null,
      };

      let savedRow: any = null;

      if (paymentSettings.id) {
        const { data, error } = await supabase
          .from('payment_settings')
          .update(toSave)
          .eq('id', paymentSettings.id)
          .select('*')
          .single();

        if (error) throw error;
        savedRow = data;
      } else {
        const { data, error } = await supabase
          .from('payment_settings')
          .insert([toSave])
          .select('*')
          .single();

        if (error) throw error;
        savedRow = data;
      }

      setPaymentSettings({
        ...savedRow,
        qr_codes: Array.isArray(savedRow.qr_codes) ? savedRow.qr_codes : [],
        banks: Array.isArray(savedRow.banks) ? savedRow.banks : [],
      });

      toast({ title: 'Settings Saved', description: 'Payment settings saved successfully.' });
    } catch (err: any) {
      console.error('savePaymentSettings error:', err);
      toast({
        title: 'Save Error',
        description: err?.message || 'Failed to save payment settings.',
        variant: 'destructive',
      });
    }
  };

  /** ---------- Orders approve/reject ---------- */
  const handleOrderAction = async (orderId: string, action: 'approved' | 'rejected') => {
    try {
      const order = paymentOrders.find(o => o.id === orderId) || selectedOrder;
      const { error } = await supabase
        .from('payment_orders')
        .update({ status: action, reviewed_at: new Date().toISOString() })
        .eq('id', orderId);

      if (error) throw error;

      if (action === 'approved') {
        if (order) {
          // ensure user exists (best-effort)
          let { data: existingUser } = await supabase
            .from('users')
            .select('id')
            .eq('email', order.student_email)
            .single();

          let userId = existingUser?.id;

          if (!existingUser) {
            const { data: newUser, error: userError } = await supabase
              .from('users')
              .insert({
                email: order.student_email,
                name: order.student_name,
                role: 'student',
                password: 'temporary123',
              })
              .select('id')
              .single();

            if (userError || !newUser) {
              toast({
                title: 'Warning',
                description: 'Payment approved, but user creation failed; enroll manually.',
                variant: 'destructive',
              });
            } else {
              userId = newUser.id;
            }
          }

          if (userId) {
            const { data: existingRequest } = await supabase
              .from('enrollment_requests')
              .select('id')
              .eq('course_id', order.course_id)
              .eq('user_email', order.student_email)
              .order('request_date', { ascending: false })
              .limit(1)
              .maybeSingle();

            const enrollmentPayload = {
              user_id: userId,
              course_id: order.course_id,
              course_title: order.course_title,
              user_name: order.student_name,
              user_email: order.student_email,
              status: 'approved' as const,
            };

            const { data: enrollmentRequestRow, error: enrErr } = existingRequest
              ? await supabase
                  .from('enrollment_requests')
                  .update(enrollmentPayload)
                  .eq('id', existingRequest.id)
                  .select('id')
                  .single()
              : await supabase
                  .from('enrollment_requests')
                  .insert([enrollmentPayload])
                  .select('id')
                  .single();
            if (enrErr) {
              toast({
                title: 'Warning',
                description: 'Payment approved but enrollment failed; enroll manually.',
                variant: 'destructive',
              });
            } else {
              const { data: existingEnrollment } = await supabase
                .from('enrollments')
                .select('id')
                .eq('user_id', userId)
                .eq('course_id', order.course_id)
                .maybeSingle();

              if (!existingEnrollment) {
                await supabase.from('enrollments').insert({
                  user_id: userId,
                  course_id: order.course_id,
                  status: 'active',
                });
              }

              const proofPath = derivePaymentProofPath(order);
              if (proofPath) {
                const { error: removeError } = await supabase.storage.from('payment-proofs').remove([proofPath]);
                if (removeError) {
                  console.error('payment proof delete error:', removeError);
                } else {
                  await supabase
                    .from('payment_orders')
                    .update({
                      payment_proof_url: null,
                      payment_proof_deleted_at: new Date().toISOString(),
                    })
                    .eq('id', orderId);
                }
              }

              void notifyAdminTelegram({
                type: 'payment_order_status_changed',
                orderId,
              });
              if (enrollmentRequestRow?.id) {
                void notifyAdminTelegram({
                  type: 'enrollment_request_status_changed',
                  requestId: enrollmentRequestRow.id,
                });
              }
              toast({ title: 'Order Approved', description: 'Student enrolled automatically.' });
            }
          }
        }
      } else {
        void notifyAdminTelegram({
          type: 'payment_order_status_changed',
          orderId,
        });
        toast({ title: 'Order Updated', description: `Order has been ${action}.` });
      }

      await loadPaymentOrders();
      setShowOrderDetails(false);
    } catch (err) {
      console.error(err);
      toast({ title: 'Update Error', description: 'Failed to update payment order.', variant: 'destructive' });
    }
  };

  /** ---------- Fields add/delete ---------- */
  const addPaymentField = async () => {
    if (!newField.field_name || !newField.field_label) {
      toast({ title: 'Missing Information', description: 'Enter field name & label.', variant: 'destructive' });
      return;
    }
    try {
      const { error } = await supabase.from('payment_fields').insert([
        {
          field_name: newField.field_name!,
          field_label: newField.field_label!,
          field_type: newField.field_type!,
          is_required: newField.is_required!,
          field_order: paymentFields.length,
        },
      ]);
      if (error) throw error;
      await loadPaymentFields();
      setNewField({ field_type: 'text', is_required: false, field_order: 0 });
      toast({ title: 'Field Added', description: 'Custom field added.' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Add Error', description: 'Failed to add field.', variant: 'destructive' });
    }
  };

  const deletePaymentField = async (fieldId: string) => {
    try {
      const { error } = await supabase.from('payment_fields').delete().eq('id', fieldId);
      if (error) throw error;
      await loadPaymentFields();
      toast({ title: 'Field Deleted', description: 'Custom field deleted.' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Delete Error', description: 'Failed to delete field.', variant: 'destructive' });
    }
  };

  /** ---------- Derived ---------- */
  const pendingOrders = paymentOrders.filter(o => o.status === 'pending');
  const approvedToday = paymentOrders.filter(
    o => o.status === 'approved' && o.reviewed_at && new Date(o.reviewed_at).toDateString() === new Date().toDateString(),
  ).length;

  /** ---------- Render ---------- */
  return (
    <div className="space-y-6">
      <Tabs defaultValue="orders" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="orders">Payment Orders</TabsTrigger>
          <TabsTrigger value="settings">Payment Settings</TabsTrigger>
          <TabsTrigger value="coupons">Coupons</TabsTrigger>
        </TabsList>

        {/* ---------------- ORDERS ---------------- */}
        <TabsContent value="orders" className="space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="flex items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Pending Orders</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold">{pendingOrders.length}</div></CardContent>
            </Card>

            <Card>
              <CardHeader className="flex items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold">{paymentOrders.length}</div></CardContent>
            </Card>

            <Card>
              <CardHeader className="flex items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Approved Today</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold">{approvedToday}</div></CardContent>
            </Card>
          </div>

          {/* Pending list */}
          <Card>
            <CardHeader><CardTitle>Pending Payment Orders</CardTitle></CardHeader>
            <CardContent>
              {pendingOrders.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">No pending orders</p>
              ) : (
                <div className="space-y-4">
                  {pendingOrders.map(order => (
                    <div key={order.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <h4 className="font-medium">{order.course_title}</h4>
                            <p className="text-sm text-muted-foreground">{order.student_name}</p>
                            <p className="text-sm text-muted-foreground">{order.course_price}</p>
                          </div>
                          <div>
                            <p><strong>Student:</strong> {order.student_name}</p>
                            <p><strong>Email:</strong> {order.student_email}</p>
                            <p><strong>Phone:</strong> {order.student_phone || 'Not provided'}</p>
                            <p><strong>Submitted:</strong> {new Date(order.submitted_at).toLocaleString()}</p>
                          </div>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => { setSelectedOrder(order); setShowOrderDetails(true); }}>
                          <Eye className="w-4 h-4 mr-2" /> View
                        </Button>
                        <Button size="sm" onClick={() => handleOrderAction(order.id, 'approved')}>
                          <CheckCircle className="w-4 h-4 mr-2" /> Approve
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => handleOrderAction(order.id, 'rejected')}>
                          <XCircle className="w-4 h-4 mr-2" /> Reject
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent (non-pending) */}
          <Card>
            <CardHeader><CardTitle>Recent Orders</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                {paymentOrders.filter(o => o.status !== 'pending').slice(0, 10).map(order => (
                  <div key={order.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div>
                      <p className="font-medium">{order.course_title}</p>
                      <p className="text-sm text-muted-foreground">{order.student_name}</p>
                    </div>
                    <Badge variant={order.status === 'approved' ? 'default' : 'destructive'}>{order.status}</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------- SETTINGS ---------------- */}
        <TabsContent value="settings" className="space-y-6">
          {/* Instructions */}
          <Card>
            <CardHeader><CardTitle>Payment Instructions</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <Label htmlFor="instructions">Instructions for Students</Label>
              <Textarea
                id="instructions"
                rows={4}
                placeholder="Tell students how to pay, what to include, etc."
                value={paymentSettings.instructions || ''}
                onChange={e => setPaymentSettings(prev => ({ ...prev, instructions: e.target.value }))}
              />
            </CardContent>
          </Card>

          {/* Legacy QR uploader */}
          <Card>
            <CardHeader><CardTitle>QR Code (Legacy Single)</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="qr-upload">Upload QR Image</Label>
                <Input id="qr-upload" type="file" accept="image/*" onChange={handleQRCodeUpload} />
              </div>

              {paymentSettings.qr_code_image_url && (
                <div>
                  <Label>Current QR Code:</Label>
                  <img src={paymentSettings.qr_code_image_url} alt="QR" className="mt-2 max-w-xs border rounded-lg" />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Multiple QR codes */}
          <Card>
            <CardHeader><CardTitle>Multiple QR Codes</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="qr-name">QR Code Name</Label>
                  <Input
                    id="qr-name"
                    placeholder="e.g. WavePay"
                    value={newQRCode.name}
                    onChange={e => setNewQRCode(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>
                <div>
                  <Label htmlFor="qr-description">Description (Optional)</Label>
                  <Input
                    id="qr-description"
                    placeholder="e.g. For bank transfers"
                    value={newQRCode.description}
                    onChange={e => setNewQRCode(prev => ({ ...prev, description: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Upload QR Code Image</Label>
                <div className="flex items-center gap-3">
                  <Input
                    ref={qrFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleMultipleQRCodePick}
                  />
                  <Button type="button" variant="outline" onClick={() => qrFileInputRef.current?.click()}>
                    <Upload className="w-4 h-4 mr-2" />
                    Choose Image
                  </Button>
                  <span className="text-sm text-muted-foreground truncate">
                    {qrTempFile ? qrTempFile.name : 'No file selected'}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">Recommended square PNG/JPG.</p>
              </div>

              <Button
                onClick={handleAddQRCode}
                disabled={!newQRCode.name || !qrTempFile || isUploadingQR}
                className="w-full"
              >
                {isUploadingQR ? 'Adding...' : (<><Plus className="w-4 h-4 mr-2" />Add QR Code</>)}
              </Button>

              {paymentSettings.qr_codes && paymentSettings.qr_codes.length > 0 && (
                <div className="space-y-2">
                  <Label>Current QR Codes:</Label>
                  {paymentSettings.qr_codes.map((qr, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                      <div className="flex items-center gap-3">
                        <img src={qr.image_url} alt={qr.name} className="w-16 h-16 object-cover border rounded" />
                        <div>
                          <p className="font-medium">{qr.name}</p>
                          {qr.description && <p className="text-sm text-muted-foreground">{qr.description}</p>}
                        </div>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => removeQRCode(idx)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Multiple Banks */}
          <Card>
            <CardHeader><CardTitle>Bank Accounts (Multiple)</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="bank-name">Bank Name</Label>
                  <Input
                    id="bank-name"
                    placeholder="e.g. KBZ"
                    value={bankDraft.bank_name}
                    onChange={e => setBankDraft(prev => ({ ...prev, bank_name: e.target.value }))}
                  />
                </div>
                <div>
                  <Label htmlFor="acc-name">Account Name</Label>
                  <Input
                    id="acc-name"
                    placeholder="e.g. John Doe"
                    value={bankDraft.account_name}
                    onChange={e => setBankDraft(prev => ({ ...prev, account_name: e.target.value }))}
                  />
                </div>
                <div>
                  <Label htmlFor="acc-no">Account Number</Label>
                  <Input
                    id="acc-no"
                    placeholder="e.g. 123-456-789"
                    value={bankDraft.account_number}
                    onChange={e => setBankDraft(prev => ({ ...prev, account_number: e.target.value }))}
                  />
                </div>
              </div>
              <Button onClick={addBank} className="w-full">
                <Plus className="w-4 h-4 mr-2" /> Add Bank
              </Button>

              {paymentSettings.banks && paymentSettings.banks.length > 0 && (
                <div className="space-y-2">
                  <Label>Current Bank Accounts:</Label>
                  {paymentSettings.banks.map((b, idx) => (
                    <div key={`${b.bank_name}-${idx}`} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                      <div className="text-sm">
                        <p className="font-medium">{b.bank_name}</p>
                        <p className="text-muted-foreground">Name: {b.account_name}</p>
                        <p className="text-muted-foreground">Account: {b.account_number}</p>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => removeBank(idx)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {/* Legacy single bank */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
                <div>
                  <Label htmlFor="legacy-bank-name">Legacy Bank Name</Label>
                  <Input
                    id="legacy-bank-name"
                    value={paymentSettings.bank_name || ''}
                    onChange={e => setPaymentSettings(prev => ({ ...prev, bank_name: e.target.value }))}
                    placeholder="Optional legacy field"
                  />
                </div>
                <div>
                  <Label htmlFor="legacy-account-name">Legacy Account Name</Label>
                  <Input
                    id="legacy-account-name"
                    value={paymentSettings.account_name || ''}
                    onChange={e => setPaymentSettings(prev => ({ ...prev, account_name: e.target.value }))}
                    placeholder="Optional legacy field"
                  />
                </div>
                <div>
                  <Label htmlFor="legacy-account-no">Legacy Account Number</Label>
                  <Input
                    id="legacy-account-no"
                    value={paymentSettings.bank_account || ''}
                    onChange={e => setPaymentSettings(prev => ({ ...prev, bank_account: e.target.value }))}
                    placeholder="Optional legacy field"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Custom fields */}
          <Card>
            <CardHeader><CardTitle>Custom Payment Fields</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="field-name">Field Name</Label>
                  <Input
                    id="field-name"
                    placeholder="e.g. phone_number"
                    value={newField.field_name || ''}
                    onChange={e => setNewField(prev => ({ ...prev, field_name: e.target.value }))}
                  />
                </div>
                <div>
                  <Label htmlFor="field-label">Field Label</Label>
                  <Input
                    id="field-label"
                    placeholder="e.g. Phone Number"
                    value={newField.field_label || ''}
                    onChange={e => setNewField(prev => ({ ...prev, field_label: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Field Type</Label>
                  <Select
                    value={newField.field_type}
                    onValueChange={(value: 'text' | 'file' | 'select' | 'checkbox') =>
                      setNewField(prev => ({ ...prev, field_type: value }))
                    }
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="text">Text</SelectItem>
                      <SelectItem value="file">File</SelectItem>
                      <SelectItem value="select">Dropdown</SelectItem>
                      <SelectItem value="checkbox">Checkbox</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2 pt-8">
                  <Checkbox
                    id="required"
                    checked={!!newField.is_required}
                    onCheckedChange={checked => setNewField(prev => ({ ...prev, is_required: !!checked }))}
                  />
                  <Label htmlFor="required">Required</Label>
                </div>
              </div>

              <Button onClick={addPaymentField} className="w-full">
                <Plus className="w-4 h-4 mr-2" /> Add Field
              </Button>

              <div className="space-y-2">
                <Label>Current Fields:</Label>
                {paymentFields.map(field => (
                  <div key={field.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div>
                      <p className="font-medium">{field.field_label}</p>
                      <p className="text-sm text-muted-foreground">
                        {field.field_type} {field.is_required && '(Required)'}
                      </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => deletePaymentField(field.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Button onClick={savePaymentSettings} className="w-full">Save Payment Settings</Button>
        </TabsContent>

        {/* ---------------- COUPONS ---------------- */}
        <TabsContent value="coupons" className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Create Coupon</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label>Code</Label>
                  <Input
                    value={newCoupon.code}
                    onChange={e => setNewCoupon(s => ({ ...s, code: e.target.value }))}
                    placeholder="e.g. SAVE25"
                  />
                </div>
                <div>
                  <Label>Type</Label>
                  <Select
                    value={newCoupon.type}
                    onValueChange={(v: CouponType) => setNewCoupon(s => ({ ...s, type: v }))}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">Percent (%)</SelectItem>
                      <SelectItem value="amount">Amount (MMK)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Value</Label>
                  <Input
                    type="number"
                    min={0}
                    value={newCoupon.value}
                    onChange={e => setNewCoupon(s => ({ ...s, value: e.target.value === '' ? '' : Number(e.target.value) }))}
                    placeholder={newCoupon.type === 'percent' ? 'e.g. 25' : 'e.g. 5000'}
                  />
                </div>
                <div>
                  <Label>Scope</Label>
                  <Select
                    value={newCoupon.scope}
                    onValueChange={(v: CouponScope) =>
                      setNewCoupon(s => ({ ...s, scope: v, course_id: v === 'global' ? '' : s.course_id }))
                    }
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="global">All Courses</SelectItem>
                      <SelectItem value="course">Specific Course</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {newCoupon.scope === 'course' && (
                  <div>
                    <Label>Course</Label>
                    <Select
                      value={newCoupon.course_id}
                      onValueChange={(v: string) => setNewCoupon(s => ({ ...s, course_id: v }))}
                    >
                      <SelectTrigger><SelectValue placeholder="Select a course" /></SelectTrigger>
                      <SelectContent>
                        {coursesForCoupons.map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div>
                  <Label>Max Uses (optional)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={newCoupon.max_uses}
                    onChange={e => setNewCoupon(s => ({ ...s, max_uses: e.target.value === '' ? '' : Number(e.target.value) }))}
                    placeholder="Unlimited if empty"
                  />
                </div>
                <div>
                  <Label>Valid From (optional)</Label>
                  <Input
                    type="datetime-local"
                    value={newCoupon.valid_from}
                    onChange={e => setNewCoupon(s => ({ ...s, valid_from: e.target.value }))}
                  />
                </div>
                <div>
                  <Label>Valid To (optional)</Label>
                  <Input
                    type="datetime-local"
                    value={newCoupon.valid_to}
                    onChange={e => setNewCoupon(s => ({ ...s, valid_to: e.target.value }))}
                  />
                </div>
              </div>
              <Button onClick={addCoupon} className="w-full">
                <Plus className="w-4 h-4 mr-2" /> Add Coupon
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Existing Coupons</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {coupons.length === 0 ? (
                <p className="text-sm text-muted-foreground">No coupons yet.</p>
              ) : (
                coupons.map(c => (
                  <div key={c.id} className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 p-3 border rounded-lg">
                    <div className="space-y-1">
                      <div className="font-medium">{c.code} {c.active ? '' : '(inactive)'}</div>
                      <div className="text-sm text-muted-foreground">
                        {c.type === 'percent' ? `${c.value}% off` : `${Intl.NumberFormat('en-US').format(Number(c.value))} MMK off`} · {c.scope}
                        {c.scope === 'course' && c.course_id ? ` · course: ${c.course_id}` : ''}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Uses: {c.used_count}{c.max_uses ? ` / ${c.max_uses}` : ''} ·
                        {c.valid_from ? ` from ${new Date(c.valid_from).toLocaleString()}` : ''}{c.valid_to ? ` to ${new Date(c.valid_to).toLocaleString()}` : ''}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => toggleCoupon(c.id, !c.active)}>
                        {c.active ? 'Disable' : 'Enable'}
                      </Button>
                      <Button variant="destructive" size="sm" onClick={() => deleteCoupon(c.id)}>
                        Delete
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Order Details */}
      <Dialog open={showOrderDetails} onOpenChange={setShowOrderDetails}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Payment Order Details</DialogTitle></DialogHeader>
          {selectedOrder && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-lg">{selectedOrder.course_title}</h3>
                <p className="text-muted-foreground">Price: {selectedOrder.course_price}</p>
              </div>

              <div className="space-y-2">
                <h4 className="font-medium">Student:</h4>
                <p><strong>Name:</strong> {selectedOrder.student_name}</p>
                <p><strong>Email:</strong> {selectedOrder.student_email}</p>
                <p><strong>Phone:</strong> {selectedOrder.student_phone || 'Not provided'}</p>
              </div>

              <div className="space-y-2">
                <h4 className="font-medium">Payment:</h4>
                <p>
                  <strong>Status:</strong>{' '}
                  <Badge className="ml-2" variant={
                    selectedOrder.status === 'approved' ? 'default' :
                    selectedOrder.status === 'rejected' ? 'destructive' : 'secondary'
                  }>
                    {selectedOrder.status}
                  </Badge>
                </p>
                <p><strong>Submitted:</strong> {new Date(selectedOrder.submitted_at).toLocaleString()}</p>
                {selectedOrder.reviewed_at && <p><strong>Reviewed:</strong> {new Date(selectedOrder.reviewed_at).toLocaleString()}</p>}
              </div>

              {selectedOrder.additional_data && Object.keys(selectedOrder.additional_data).length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-medium">Additional Info:</h4>
                  {Object.entries(selectedOrder.additional_data).map(([k, v]) => (
                    <p key={k}><strong>{k}:</strong> {String(v)}</p>
                  ))}
                </div>
              )}

              {selectedOrder.payment_proof_url && (
                <div className="space-y-2">
                  <h4 className="font-medium">Payment Proof:</h4>
                  <img
                    src={selectedOrder.payment_proof_url}
                    alt="Payment Proof"
                    className="max-w-full h-auto border rounded-lg"
                    onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                  />
                  <p className="text-xs text-muted-foreground">
                    If image doesn't load,{' '}
                    <a className="underline" href={selectedOrder.payment_proof_url} target="_blank" rel="noopener noreferrer">
                      open in new tab
                    </a>
                  </p>
                </div>
              )}
              {!selectedOrder.payment_proof_url && selectedOrder.payment_proof_deleted_at && (
                <p className="text-sm text-muted-foreground">
                  Payment proof image was removed after approval on {new Date(selectedOrder.payment_proof_deleted_at).toLocaleString()}.
                </p>
              )}

              {selectedOrder.status === 'pending' && (
                <div className="flex gap-2 pt-4">
                  <Button className="flex-1" onClick={() => handleOrderAction(selectedOrder.id, 'approved')}>
                    <CheckCircle className="w-4 h-4 mr-2" /> Approve
                  </Button>
                  <Button className="flex-1" variant="destructive" onClick={() => handleOrderAction(selectedOrder.id, 'rejected')}>
                    <XCircle className="w-4 h-4 mr-2" /> Reject
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PaymentManager;
