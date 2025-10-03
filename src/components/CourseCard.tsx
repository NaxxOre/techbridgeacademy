import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Clock, PlayCircle, CheckCircle, Award, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import PaymentForm from './PaymentForm';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface CourseCardProps {
  course: {
    id: number;
    originalId?: string;
    title: string;
    description: string;
    duration: string;
    students: number;
    rating: number;
    image: string;
    level: string;
    price: string;
    category: string;
    thumbnail?: string;
    certificate?: boolean;
    modules?: Array<{
      videos?: Array<{
        duration: number;
      }>;
    }>;
  };
}

const CourseCard = ({ course }: CourseCardProps) => {
  const navigate = useNavigate();
  const { user, requestEnrollment, isUserEnrolled, hasUserPendingRequest, getEnrollmentRequests, refreshEnrollmentRequests } = useAuth();
  const { toast } = useToast();
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [isEnrolling, setIsEnrolling] = useState(false);

  const courseId = course.originalId || course.id.toString();
  const [isEnrolled, setIsEnrolled] = useState(false);
  const hasPendingRequest = user ? hasUserPendingRequest(courseId) : false;
  
  // Use the duration field directly from course data - this will show admin-set duration
  const getTotalDuration = () => {
    return course.duration || 'Duration TBD';
  };
  
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const [enrollmentStatus, setEnrollmentStatus] = useState<string | null>(null);

  useEffect(() => {
    const fetchStatuses = async () => {
      if (!user) { setPaymentStatus(null); setEnrollmentStatus(null); return; }
      try {
        await refreshEnrollmentRequests();
        const { data: latestReq } = await supabase
          .from('enrollment_requests')
          .select('status, request_date')
          .eq('user_id', user.id)
          .eq('course_id', courseId)
          .order('request_date', { ascending: false })
          .limit(1)
          .maybeSingle();
        setEnrollmentStatus(latestReq?.status ?? null);
      } catch (e) {
        console.error('Failed to load enrollment status', e);
      }
      try {
        const { data: latestOrder } = await supabase
          .from('payment_orders')
          .select('status, submitted_at')
          .eq('student_email', user.email)
          .eq('course_id', courseId)
          .order('submitted_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        setPaymentStatus(latestOrder?.status ?? null);
      } catch (e) {
        console.error('Failed to load payment status', e);
      }
    };
    fetchStatuses();
  }, [user?.id, user?.email, courseId]);

  const hasApproved = (enrollmentStatus === 'approved') || isEnrolled;
  const hasRejected = (paymentStatus === 'rejected') || (enrollmentStatus === 'rejected');
  const hasPending = (paymentStatus === 'pending') || (enrollmentStatus === 'pending');

  const handleEnrollClick = async () => {
    if (!user) {
      toast({
        title: "Please log in",
        description: "You need to log in to enroll in courses.",
        variant: "destructive"
      });
      return;
    }

    setIsEnrolling(true);
    
    try {
      // Refresh enrollment data before checking status
      await refreshEnrollmentRequests();
      
      // Check if user is actually enrolled (has active enrollment)
      const isActuallyEnrolled = await isUserEnrolled(courseId);
      setIsEnrolled(isActuallyEnrolled);
    
      if (isActuallyEnrolled) {
        // Allow access if user is enrolled
        navigate(`/course/${courseId}/learn`);
        return;
      }

    if (paymentStatus === 'pending') {
      toast({
        title: "Payment Under Review",
        description: "Your payment is being reviewed. You'll be notified once approved.",
      });
      return;
    }

    if (paymentStatus === 'rejected') {
      // Allow re-enrollment after rejection by showing payment form again
      setShowPaymentForm(true);
      return;
    }

    if (enrollmentStatus === 'pending' && !paymentStatus) {
      toast({
        title: "Request Already Sent",
        description: "Your enrollment request is being processed.",
      });
      return;
    }

    if (enrollmentStatus === 'rejected') {
      // Allow re-enrollment after rejection
      setShowPaymentForm(true);
      return;
    }

      // Show payment form for enrollment
      setShowPaymentForm(true);
    } finally {
      setIsEnrolling(false);
    }
  };

  const getEnrollButtonText = () => {
    if (!user) return "Log in to Enroll";
    
    if (enrollmentStatus === 'approved' || isEnrolled) {
      return "Continue Learning";
    }
    
    if (paymentStatus === 'pending') {
      return "Payment Under Review";
    }
    
    if (paymentStatus === 'rejected' || enrollmentStatus === 'rejected') {
      return "Request Enrollment";
    }
    
    if (enrollmentStatus === 'pending' || (hasPendingRequest && !paymentStatus)) {
      return "Pending Review";
    }
    
    return "Request Enrollment";
  };

  const getEnrollButtonVariant = () => {
    if (!user) return "default";
    if (hasApproved) return "default";
    if (hasPending && !hasRejected) return "outline";
    return "default";
  };

  // Determine the image source - use thumbnail if available, otherwise use the image field
  const getImageSrc = () => {
    console.log('Course image data:', { 
      thumbnail: course.thumbnail, 
      image: course.image, 
      originalId: course.originalId,
      id: course.id 
    });
    
    // Priority order: thumbnail > image as URL > constructed Unsplash URL
    if (course.thumbnail) {
      // Check if thumbnail is already a full URL or blob URL
      if (course.thumbnail.startsWith('http') || course.thumbnail.startsWith('blob:') || course.thumbnail.startsWith('data:')) {
        return course.thumbnail;
      }
      // If it's a file path or identifier, try to construct URL
      return course.thumbnail;
    }
    
    if (course.image) {
      // If image is already a full URL, use it as is
      if (course.image.startsWith('http') || course.image.startsWith('blob:') || course.image.startsWith('data:')) {
        return course.image;
      }
      // Otherwise, construct Unsplash URL
      return `https://images.unsplash.com/${course.image}?w=400&h=200&fit=crop`;
    }
    
    // Fallback to default image
    return 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=400&h=200&fit=crop';
  };

  return (
    <>
      <Card className="group hover:shadow-xl transition-all duration-300 border-0 shadow-lg rounded-2xl overflow-hidden">
      <div className="relative">
        <img 
          src={getImageSrc()}
          alt={course.title}
          className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-300"
          onError={(e) => {
            console.log('Image failed to load:', getImageSrc());
            // Fallback to a placeholder image if the image fails to load
            e.currentTarget.src = 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=400&h=200&fit=crop';
          }}
        />
        <div className="absolute top-4 left-4">
          <Badge className="bg-white/90 text-gray-800 hover:bg-white rounded-lg">
            {course.level}
          </Badge>
        </div>
        <div className="absolute top-4 right-4">
          <Badge className="bg-green-600 hover:bg-green-700 text-white rounded-lg">
            {course.price}
          </Badge>
        </div>
      </div>
      
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <CardTitle className="text-lg font-bold text-gray-900 group-hover:text-[#191970] transition-colors line-clamp-2">
            {course.title}
          </CardTitle>
        </div>
        <p className="text-gray-600 text-sm line-clamp-2 mt-2">
          {course.description}
        </p>
      </CardHeader>
      
      <CardContent className="pt-0">
        <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
          <div className="flex items-center">
            <Clock className="w-4 h-4 mr-1" />
            {getTotalDuration()}
          </div>
          <div className="flex items-center">
            <Award className="w-4 h-4 mr-1" />
            Certificate: {course.certificate === true ? (
              <CheckCircle className="w-4 h-4 ml-1 text-green-500" />
            ) : (
              <X className="w-4 h-4 ml-1 text-red-500" />
            )}
          </div>
        </div>
        
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            onClick={() => navigate(`/course/${courseId}`)}
            className="rounded-xl border-gray-300 hover:border-gray-400"
          >
            View Details
          </Button>
          
          <Button
            onClick={handleEnrollClick}
            variant={getEnrollButtonVariant() as any}
            className={`rounded-xl ${
              hasPending && !hasRejected
                ? 'border-orange-300 text-orange-700 hover:bg-orange-50'
                : 'bg-[#191970] hover:bg-[#2a2a7a] text-white'
            }`}
            disabled={isEnrolling || (hasPending && !hasRejected)}
          >
            {hasApproved ? (
              <>
                <PlayCircle className="w-4 h-4 mr-2" />
                Continue Learning
              </>
            ) : isEnrolling ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Loading...
              </>
            ) : hasRejected ? (
              // Rejected takes precedence over pending; allow reenroll
              <>
                {getEnrollButtonText()}
              </>
            ) : hasPending ? (
              <>
                <Clock className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Pending Review</span>
                <span className="sm:hidden">Pending</span>
              </>
            ) : (
              getEnrollButtonText()
            )}
          </Button>
        </div>
        
        {(paymentStatus || enrollmentStatus) && (
          <div className="mt-2 flex items-center justify-center">
            <Badge 
              className={`text-xs rounded-lg ${
                hasApproved
                  ? 'bg-green-100 text-green-800'
                  : hasRejected
                  ? 'bg-red-100 text-red-800'
                  : hasPending
                  ? 'bg-orange-100 text-orange-800'
                  : 'bg-gray-100 text-gray-800'
              }`}
            >
              {(hasApproved) && <CheckCircle className="w-3 h-3 mr-1" />}
              {(hasPending && !hasRejected) && <Clock className="w-3 h-3 mr-1" />}
              Status: {
                hasApproved ? 'Approved' :
                // Keep specific "Payment Rejected" label if it's a payment rejection; otherwise generic Rejected
                (paymentStatus === 'rejected') ? 'Payment Rejected' :
                (enrollmentStatus === 'rejected') ? 'Rejected' :
                (paymentStatus === 'pending' || enrollmentStatus === 'pending') ? 'Pending' :
                'Not Enrolled'
              }
            </Badge>
          </div>
        )}
      </CardContent>
    </Card>

    <PaymentForm
      isOpen={showPaymentForm}
      onClose={() => setShowPaymentForm(false)}
      courseId={courseId}
      courseTitle={course.title}
      coursePrice={course.price}
    />
    </>
  );
};

export default CourseCard;
