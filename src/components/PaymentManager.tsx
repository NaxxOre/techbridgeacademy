import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Calendar, DollarSign, Users, CheckCircle, XCircle, Eye, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';

// Interface definitions
interface QRCode {
  name: string;
  image_url: string;
  description?: string;
}

interface PaymentSettings {
  id?: string;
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

interface PaymentOrder {
  id: string;
  course_id: string;
  course_title: string;
  course_price: string;
  student_name: string;
  student_email: string;
  student_phone?: string;
  payment_proof_url?: string;
  additional_data?: Record<string, any>;
  status: 'pending' | 'approved' | 'rejected';
  submitted_at: string;
  reviewed_at?: string;
}

const PaymentManager: React.FC = () => {
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>({});
  const [paymentOrders, setPaymentOrders] = useState<PaymentOrder[]>([]);
  const [paymentFields, setPaymentFields] = useState<PaymentField[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<PaymentOrder | null>(null);
  const [showOrderDetails, setShowOrderDetails] = useState(false);
  const [newField, setNewField] = useState<Partial<PaymentField>>({
    field_type: 'text',
    is_required: false,
    field_order: 0
  });
  const [newQRCode, setNewQRCode] = useState<{ name: string; description: string }>({
    name: '',
    description: ''
  });
  const { toast } = useToast();

  // Load data from Supabase on mount and set up real-time updates
  useEffect(() => {
    loadPaymentSettings();
    loadPaymentOrders();
    loadPaymentFields();

    // Subscribe to real-time updates for payment orders
    const channel = supabase
      .channel('payment-orders-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'payment_orders'
        },
        () => {
          loadPaymentOrders(); // Reload orders when any change occurs
        }
      )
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

  const loadPaymentOrders = async () => {
    const { data, error } = await supabase
      .from('payment_orders')
      .select('*')
      .order('submitted_at', { ascending: false });

    if (error) {
      console.error('Error loading payment orders:', error);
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
      console.error('Error loading payment fields:', error);
      return;
    }

    setPaymentFields((data as PaymentField[]) || []);
  };

  // Handle QR code image upload (legacy single QR code)
  const handleQRCodeUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      try {
        const fileExt = file.name.split('.').pop();
        const fileName = `qr-code-${Date.now()}.${fileExt}`;
        
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('payment-qr-codes')
          .upload(fileName, file);

        if (uploadError) {
          console.error('Error uploading QR code:', uploadError);
          toast({
            title: "Upload Error",
            description: "Failed to upload QR code image.",
            variant: "destructive",
          });
          return;
        }

        const { data: urlData } = supabase.storage
          .from('payment-qr-codes')
          .getPublicUrl(fileName);

        setPaymentSettings(prev => ({
          ...prev,
          qr_code_image_url: urlData.publicUrl
        }));
      } catch (error) {
        console.error('Error uploading QR code:', error);
        toast({
          title: "Upload Error",
          description: "Failed to upload QR code image.",
          variant: "destructive",
        });
      }
    }
  };

  // Handle multiple QR code upload
  const handleMultipleQRCodeUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && newQRCode.name) {
      try {
        const fileExt = file.name.split('.').pop();
        const fileName = `qr-code-${Date.now()}.${fileExt}`;
        
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('payment-qr-codes')
          .upload(fileName, file);

        if (uploadError) {
          console.error('Error uploading QR code:', uploadError);
          toast({
            title: "Upload Error",
            description: "Failed to upload QR code image.",
            variant: "destructive",
          });
          return;
        }

        const { data: urlData } = supabase.storage
          .from('payment-qr-codes')
          .getPublicUrl(fileName);

        const newQR: QRCode = {
          name: newQRCode.name,
          image_url: urlData.publicUrl,
          description: newQRCode.description || undefined
        };

        setPaymentSettings(prev => ({
          ...prev,
          qr_codes: [...(prev.qr_codes || []), newQR]
        }));

        setNewQRCode({ name: '', description: '' });

        toast({
          title: "QR Code Added",
          description: "QR code has been added successfully.",
        });
      } catch (error) {
        console.error('Error uploading QR code:', error);
        toast({
          title: "Upload Error",
          description: "Failed to upload QR code image.",
          variant: "destructive",
        });
      }
    } else {
      toast({
        title: "Missing Information",
        description: "Please enter a name for the QR code.",
        variant: "destructive",
      });
    }
  };

  // Remove QR code from multiple QR codes
  const removeQRCode = (index: number) => {
    setPaymentSettings(prev => ({
      ...prev,
      qr_codes: (prev.qr_codes || []).filter((_, i) => i !== index)
    }));
  };

  // Save payment settings to Supabase
  const savePaymentSettings = async () => {
    try {
      const settingsToSave = {
        ...paymentSettings,
        qr_codes: JSON.parse(JSON.stringify(paymentSettings.qr_codes || []))
      };

      if (paymentSettings.id) {
        const { error } = await supabase
          .from('payment_settings')
          .update(settingsToSave)
          .eq('id', paymentSettings.id);

        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('payment_settings')
          .insert([settingsToSave])
          .select()
          .single();

        if (error) throw error;
        const settings: PaymentSettings = {
          ...data,
          qr_codes: Array.isArray(data.qr_codes) ? (data.qr_codes as unknown as QRCode[]) : []
        };
        setPaymentSettings(settings);
      }

      toast({
        title: "Settings Saved",
        description: "Payment settings have been saved successfully.",
      });
    } catch (error) {
      console.error('Error saving payment settings:', error);
      toast({
        title: "Save Error",
        description: "Failed to save payment settings.",
        variant: "destructive",
      });
    }
  };

  // Handle order actions (approve/reject)
  const handleOrderAction = async (orderId: string, action: 'approved' | 'rejected') => {
    try {
      const { error } = await supabase
        .from('payment_orders')
        .update({
          status: action,
          reviewed_at: new Date().toISOString()
        })
        .eq('id', orderId);

      if (error) throw error;

      // If approved, trigger enrollment
      if (action === 'approved') {
        const order = paymentOrders.find(o => o.id === orderId);
        if (order) {
          // First, check if user exists, if not create one
          let { data: existingUser } = await supabase
            .from('users')
            .select('id')
            .eq('email', order.student_email)
            .single();

          let userId = existingUser?.id;

          if (!existingUser) {
            // Create a new user account
            const { data: newUser, error: userError } = await supabase
              .from('users')
              .insert({
                email: order.student_email,
                name: order.student_name,
                role: 'student',
                password: 'temporary123' // They can change this when they log in
              })
              .select('id')
              .single();

            if (userError || !newUser) {
              console.error('Error creating user:', userError);
              toast({
                title: "Warning",
                description: "Payment approved but failed to create user account. Please create manually.",
                variant: "destructive",
              });
              return;
            }
            userId = newUser.id;
          }

          // Create enrollment request with actual user ID
          const { error: enrollmentError } = await supabase
            .from('enrollment_requests')
            .insert([{
              user_id: userId,
              course_id: order.course_id,
              course_title: order.course_title,
              user_name: order.student_name,
              user_email: order.student_email,
              status: 'approved'
            }]);

          if (enrollmentError) {
            console.error('Error creating enrollment request:', enrollmentError);
            toast({
              title: "Warning",
              description: "Payment approved but failed to enroll student. Please enroll manually.",
              variant: "destructive",
            });
          } else {
            toast({
              title: "Order Approved",
              description: "Student has been enrolled automatically.",
            });
          }
        }
      } else {
        toast({
          title: "Order Updated",
          description: `Order has been ${action}.`,
        });
      }

      await loadPaymentOrders();

      toast({
        title: `Payment ${action.charAt(0).toUpperCase() + action.slice(1)}`,
        description: `Payment has been ${action} successfully.${action === 'approved' ? ' Enrollment request created.' : ''}`,
      });

      setShowOrderDetails(false);
    } catch (error) {
      console.error('Error updating payment order:', error);
      toast({
        title: "Update Error",
        description: "Failed to update payment status.",
        variant: "destructive",
      });
    }
  };

  // Add new payment field
  const addPaymentField = async () => {
    if (!newField.field_name || !newField.field_label) {
      toast({
        title: "Missing Information",
        description: "Please enter field name and label.",
        variant: "destructive",
      });
      return;
    }

    try {
      const { error } = await supabase
        .from('payment_fields')
        .insert([{
          field_name: newField.field_name!,
          field_label: newField.field_label!,
          field_type: newField.field_type!,
          is_required: newField.is_required!,
          field_order: paymentFields.length
        }]);

      if (error) throw error;

      await loadPaymentFields();
      setNewField({
        field_type: 'text',
        is_required: false,
        field_order: 0
      });

      toast({
        title: "Field Added",
        description: "Payment field has been added successfully.",
      });
    } catch (error) {
      console.error('Error adding payment field:', error);
      toast({
        title: "Add Error",
        description: "Failed to add payment field.",
        variant: "destructive",
      });
    }
  };

  // Delete payment field
  const deletePaymentField = async (fieldId: string) => {
    try {
      const { error } = await supabase
        .from('payment_fields')
        .delete()
        .eq('id', fieldId);

      if (error) throw error;

      await loadPaymentFields();

      toast({
        title: "Field Deleted",
        description: "Payment field has been deleted successfully.",
      });
    } catch (error) {
      console.error('Error deleting payment field:', error);
      toast({
        title: "Delete Error",
        description: "Failed to delete payment field.",
        variant: "destructive",
      });
    }
  };

  // Calculate statistics
  const pendingOrders = paymentOrders.filter(order => order.status === 'pending');
  const approvedToday = paymentOrders.filter(order => 
    order.status === 'approved' && 
    order.reviewed_at && 
    new Date(order.reviewed_at).toDateString() === new Date().toDateString()
  ).length;

  return (
    <div className="space-y-6">
      <Tabs defaultValue="orders" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="orders">Payment Orders</TabsTrigger>
          <TabsTrigger value="settings">Payment Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="space-y-6">
          {/* Statistics Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pending Orders</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{pendingOrders.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{paymentOrders.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Approved Today</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{approvedToday}</div>
              </CardContent>
            </Card>
          </div>

          {/* Pending Orders */}
          <Card>
            <CardHeader>
              <CardTitle>Pending Payment Orders</CardTitle>
            </CardHeader>
            <CardContent>
              {pendingOrders.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">No pending orders</p>
              ) : (
                <div className="space-y-4">
                  {pendingOrders.map((order) => (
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
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedOrder(order);
                            setShowOrderDetails(true);
                          }}
                        >
                          <Eye className="w-4 h-4 mr-2" />
                          View
                        </Button>
                        <Button
                          variant="default"
                          size="sm"
                          onClick={() => handleOrderAction(order.id, 'approved')}
                        >
                          <CheckCircle className="w-4 h-4 mr-2" />
                          Approve
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleOrderAction(order.id, 'rejected')}
                        >
                          <XCircle className="w-4 h-4 mr-2" />
                          Reject
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Orders */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Orders</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {paymentOrders.filter(order => order.status !== 'pending').slice(0, 10).map((order) => (
                  <div key={order.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div>
                      <p className="font-medium">{order.course_title}</p>
                      <p className="text-sm text-muted-foreground">{order.student_name}</p>
                    </div>
                    <Badge variant={order.status === 'approved' ? 'default' : 'destructive'}>
                      {order.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Payment Instructions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="instructions">Instructions for Students</Label>
                <Textarea
                  id="instructions"
                  placeholder="Enter payment instructions..."
                  value={paymentSettings.instructions || ''}
                  onChange={(e) => setPaymentSettings(prev => ({ ...prev, instructions: e.target.value }))}
                  rows={4}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>QR Code Payment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="qr-upload">Upload QR Code (Legacy)</Label>
                <Input
                  id="qr-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleQRCodeUpload}
                />
              </div>
              {paymentSettings.qr_code_image_url && (
                <div>
                  <Label>Current QR Code:</Label>
                  <img
                    src={paymentSettings.qr_code_image_url}
                    alt="Payment QR Code"
                    className="mt-2 max-w-xs border rounded-lg"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Multiple QR Codes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="qr-name">QR Code Name</Label>
                  <Input
                    id="qr-name"
                    placeholder="e.g. Bank Transfer"
                    value={newQRCode.name}
                    onChange={(e) => setNewQRCode(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>
                <div>
                  <Label htmlFor="qr-description">Description (Optional)</Label>
                  <Input
                    id="qr-description"
                    placeholder="e.g. For bank transfers"
                    value={newQRCode.description}
                    onChange={(e) => setNewQRCode(prev => ({ ...prev, description: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="multiple-qr-upload">Upload QR Code Image</Label>
                <Input
                  id="multiple-qr-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleMultipleQRCodeUpload}
                />
              </div>
              
              {paymentSettings.qr_codes && paymentSettings.qr_codes.length > 0 && (
                <div className="space-y-2">
                  <Label>Current QR Codes:</Label>
                  {paymentSettings.qr_codes.map((qr, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                      <div className="flex items-center space-x-3">
                        <img
                          src={qr.image_url}
                          alt={qr.name}
                          className="w-16 h-16 object-cover border rounded"
                        />
                        <div>
                          <p className="font-medium">{qr.name}</p>
                          {qr.description && (
                            <p className="text-sm text-muted-foreground">{qr.description}</p>
                          )}
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => removeQRCode(index)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Bank Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="bank-name">Bank Name</Label>
                <Input
                  id="bank-name"
                  placeholder="Enter bank name"
                  value={paymentSettings.bank_name || ''}
                  onChange={(e) => setPaymentSettings(prev => ({ ...prev, bank_name: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="account-name">Account Name</Label>
                <Input
                  id="account-name"
                  placeholder="Enter account holder name"
                  value={paymentSettings.account_name || ''}
                  onChange={(e) => setPaymentSettings(prev => ({ ...prev, account_name: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="bank-account">Account Number</Label>
                <Input
                  id="bank-account"
                  placeholder="Enter account number"
                  value={paymentSettings.bank_account || ''}
                  onChange={(e) => setPaymentSettings(prev => ({ ...prev, bank_account: e.target.value }))}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Custom Payment Fields</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="field-name">Field Name</Label>
                  <Input
                    id="field-name"
                    placeholder="e.g. phone_number"
                    value={newField.field_name || ''}
                    onChange={(e) => setNewField(prev => ({ ...prev, field_name: e.target.value }))}
                  />
                </div>
                <div>
                  <Label htmlFor="field-label">Field Label</Label>
                  <Input
                    id="field-label"
                    placeholder="e.g. Phone Number"
                    value={newField.field_label || ''}
                    onChange={(e) => setNewField(prev => ({ ...prev, field_label: e.target.value }))}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="field-type">Field Type</Label>
                  <Select
                    value={newField.field_type}
                    onValueChange={(value: 'text' | 'file' | 'select' | 'checkbox') => 
                      setNewField(prev => ({ ...prev, field_type: value }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="text">Text Input</SelectItem>
                      <SelectItem value="file">File Upload</SelectItem>
                      <SelectItem value="select">Dropdown</SelectItem>
                      <SelectItem value="checkbox">Checkbox</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center space-x-2 pt-8">
                  <Checkbox
                    id="required"
                    checked={newField.is_required}
                    onCheckedChange={(checked) => setNewField(prev => ({ ...prev, is_required: !!checked }))}
                  />
                  <Label htmlFor="required">Required</Label>
                </div>
              </div>
              <Button onClick={addPaymentField} className="w-full">
                <Plus className="w-4 h-4 mr-2" />
                Add Field
              </Button>
              
              <div className="space-y-2">
                <Label>Current Fields:</Label>
                {paymentFields.map((field) => (
                  <div key={field.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div>
                      <p className="font-medium">{field.field_label}</p>
                      <p className="text-sm text-muted-foreground">
                        {field.field_type} {field.is_required && '(Required)'}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => deletePaymentField(field.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Button onClick={savePaymentSettings} className="w-full">
            Save Payment Settings
          </Button>
        </TabsContent>
      </Tabs>

      {/* Order Details Dialog */}
      <Dialog open={showOrderDetails} onOpenChange={setShowOrderDetails}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Payment Order Details</DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-lg">{selectedOrder.course_title}</h3>
                <p className="text-muted-foreground">Price: {selectedOrder.course_price}</p>
              </div>
              
              <div className="space-y-2">
                <h4 className="font-medium">Student Information:</h4>
                <p><strong>Name:</strong> {selectedOrder.student_name}</p>
                <p><strong>Email:</strong> {selectedOrder.student_email}</p>
                <p><strong>Phone:</strong> {selectedOrder.student_phone || 'Not provided'}</p>
              </div>

              <div className="space-y-2">
                <h4 className="font-medium">Payment Details:</h4>
                <p><strong>Submitted:</strong> {new Date(selectedOrder.submitted_at).toLocaleString()}</p>
                <p><strong>Status:</strong> 
                  <Badge className="ml-2" variant={selectedOrder.status === 'approved' ? 'default' : selectedOrder.status === 'rejected' ? 'destructive' : 'secondary'}>
                    {selectedOrder.status}
                  </Badge>
                </p>
                {selectedOrder.reviewed_at && (
                  <p><strong>Reviewed:</strong> {new Date(selectedOrder.reviewed_at).toLocaleString()}</p>
                )}
              </div>

              {selectedOrder.additional_data && Object.keys(selectedOrder.additional_data).length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-medium">Additional Information:</h4>
                  {Object.entries(selectedOrder.additional_data).map(([key, value]) => (
                    <p key={key}><strong>{key}:</strong> {String(value)}</p>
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
                    onError={(e) => {
                      console.error('Failed to load payment proof image:', selectedOrder.payment_proof_url);
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    If image doesn't load, <a href={selectedOrder.payment_proof_url} target="_blank" rel="noopener noreferrer" className="underline">click here to view</a>
                  </p>
                </div>
              )}

              {selectedOrder.status === 'pending' && (
                <div className="flex space-x-2 pt-4">
                  <Button
                    onClick={() => handleOrderAction(selectedOrder.id, 'approved')}
                    className="flex-1"
                  >
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Approve
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => handleOrderAction(selectedOrder.id, 'rejected')}
                    className="flex-1"
                  >
                    <XCircle className="w-4 h-4 mr-2" />
                    Reject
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