import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { 
  Play, 
  Clock, 
  Users, 
  Star, 
  CheckCircle, 
  Award,
  ArrowLeft,
  Video,
  FileText,
  BookOpen,
  Download,
  X
} from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useCourseContext } from '@/contexts/CourseContext';
import { useToast } from '@/components/ui/use-toast';
import Navbar from '@/components/Navbar';
import PaymentForm from '@/components/PaymentForm';
import { supabase } from '@/integrations/supabase/client';
const CourseDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, requestEnrollment, isUserEnrolled, hasUserPendingRequest, getEnrollmentRequests, refreshEnrollmentRequests } = useAuth();
  const { getCourse } = useCourseContext();
  const { toast } = useToast();
  
  // All state hooks must be declared BEFORE any conditional logic
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const [enrollmentStatus, setEnrollmentStatus] = useState<string | null>(null);
  
  console.log('CourseDetail - Course ID from params:', id);

  // Get the actual course data from context
  const course = getCourse(id || '');
  const courseId = id || '';

  console.log('CourseDetail - Found course:', course ? course.title : 'Not found');

  // Early return AFTER all hooks have been declared
  if (!course) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar onOpenAuth={() => {}} />
        <div className="container mx-auto px-4 py-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-4">Course Not Found</h1>
            <p className="text-gray-600 mb-4">The course with ID "{id}" could not be found.</p>
            <Button onClick={() => navigate('/courses')}>
              Back to Courses
            </Button>
          </div>
        </div>
      </div>
    );
  }

  useEffect(() => {
    const fetchStatuses = async () => {
      if (!user) { setPaymentStatus(null); setEnrollmentStatus(null); setIsEnrolled(false); return; }
      try {
        await refreshEnrollmentRequests();
        const isActuallyEnrolled = await isUserEnrolled(courseId);
        setIsEnrolled(isActuallyEnrolled);
      } catch (e) {
        console.error('Failed to verify enrollment', e);
      }
      try {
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

  // Use the admin-set duration field directly from course data
  const getTotalDuration = () => {
    return course.duration || 'Duration TBD';
  };

  const handleEnroll = async () => {
    if (!user) {
      toast({
        title: "Please log in",
        description: "You need to log in to enroll in courses.",
        variant: "destructive"
      });
      return;
    }

    // Refresh enrollment data before checking status
    await refreshEnrollmentRequests();
    
    if (isEnrolled && (paymentStatus === 'approved' || enrollmentStatus === 'approved')) {
      // Allow access if user is enrolled (either through payment approval or direct enrollment approval)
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

    // Show payment form for enrollment
    setShowPaymentForm(true);
  };

  const handlePaymentClose = async () => {
    setShowPaymentForm(false);
    // Refresh status immediately after payment submission
    await refreshEnrollmentRequests();
    const fetchStatuses = async () => {
      try {
        if (user?.id && user?.email) {
          // Check payment orders first
          const { data: paymentOrders } = await supabase
            .from('payment_orders')
            .select('status')
            .eq('student_email', user.email)
            .eq('course_id', courseId)
            .order('created_at', { ascending: false })
            .limit(1);

          if (paymentOrders && paymentOrders.length > 0) {
            setPaymentStatus(paymentOrders[0].status);
          }

          // Check enrollment requests as fallback
          const { data: enrollmentRequests } = await supabase
            .from('enrollment_requests')
            .select('status')
            .eq('user_id', user.id)
            .eq('course_id', courseId)
            .order('created_at', { ascending: false })
            .limit(1);

          if (enrollmentRequests && enrollmentRequests.length > 0) {
            setEnrollmentStatus(enrollmentRequests[0].status);
          }
        }
      } catch (e) {
        console.error('Failed to load payment status', e);
      }
    };
    await fetchStatuses();
  };

  const getEnrollButtonText = () => {
    if (!user) return "Log in to Enroll";
    if (hasApproved) return "Continue Learning";
    if (hasRejected) return "Request Enrollment";
    if (hasPending) return "Payment Under Review";
    return "Request Enrollment";
  };

  const getEnrollButtonVariant = () => {
    if (!user) return "default";
    if (hasApproved) return "default";
    if (hasPending && !hasRejected) return "outline";
    return "default";
  };

  const isEnrollButtonDisabled = () => {
    return hasPending && !hasRejected;
  };

  const getModuleIcon = (type: string) => {
    switch (type) {
      case 'video':
        return <Video className="w-4 h-4 text-blue-500" />;
      case 'document':
        return <FileText className="w-4 h-4 text-red-500" />;
      case 'assignment':
        return <BookOpen className="w-4 h-4 text-purple-500" />;
      default:
        return <Video className="w-4 h-4 text-blue-500" />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar onOpenAuth={() => {}} />
      
      <div className="container mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center space-x-4 mb-6">
          <Button 
            variant="outline" 
            onClick={() => navigate('/courses')}
            className="rounded-xl"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Courses
          </Button>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Course Header */}
            <div>
              <Badge className="bg-blue-100 text-blue-800 mb-4">
                {course.category || 'Web Development'}
              </Badge>
              <h1 className="text-3xl font-bold text-gray-900 mb-4">{course.title}</h1>
              <p className="text-lg text-gray-600 mb-6">{course.description}</p>
              
              <div className="flex items-center space-x-6 text-sm text-gray-600">
                <div className="flex items-center">
                  <Clock className="w-4 h-4 mr-1" />
                  <span>{getTotalDuration()}</span>
                </div>
                <div className="flex items-center">
                  <Award className="w-4 h-4 mr-1" />
                  <span>Certificate: {course.certificate ? 'Yes' : 'No'}</span>
                </div>
                <div className="flex items-center">
                  <Users className="w-4 h-4 mr-1" />
                  <span>{course.level || 'All Levels'}</span>
                </div>
              </div>
            </div>

            {/* Course Preview Video */}
            <Card className="border-0 shadow-lg rounded-2xl overflow-hidden">
              <div className="relative bg-gray-900 aspect-video">
                {course.previewVideoEmbedCode ? (
                  // Check if it's a ScreenPal video
                  course.previewVideoEmbedCode.includes('sp-embed-player') || course.previewVideoEmbedCode.includes('screenpal.com') ? (
                    <div 
                      className="w-full h-full relative"
                      style={{ position: 'relative', width: '100%', height: '100%' }}
                      dangerouslySetInnerHTML={{ 
                        __html: course.previewVideoEmbedCode.replace(
                          /style="[^"]*"/g,
                          'style="border:0;width:100%;height:100%;position:absolute;top:0;left:0;"'
                        ).replace(
                          /<div class="sp-embed-player"[^>]*>/g,
                          '<div class="sp-embed-player" style="width:100%;height:100%;position:relative;"'
                        )
                      }}
                    />
                  ) : (
                    <div 
                      className="w-full h-full relative"
                      style={{ position: 'relative', width: '100%', height: '100%' }}
                      dangerouslySetInnerHTML={{ 
                        __html: course.previewVideoEmbedCode.replace(
                          /style="[^"]*"/g, 
                          'style="border:0;width:100%;height:100%;position:absolute;top:0;left:0;"'
                        )
                      }}
                    />
                  )
                ) : course.previewVideoUrl ? (
                  <video 
                    className="w-full h-full object-cover"
                    controls
                    poster={course.thumbnailPreview}
                  >
                    <source src={course.previewVideoUrl} type="video/mp4" />
                    Your browser does not support the video tag.
                  </video>
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center text-white">
                      <Play className="w-16 h-16 mx-auto mb-4" />
                      <h3 className="text-xl font-semibold mb-2">Course Preview</h3>
                      <p className="text-gray-300">Watch a preview of what you'll learn</p>
                    </div>
                  </div>
                )}
              </div>
            </Card>

            {/* Course Tabs */}
            <Tabs defaultValue="overview" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="curriculum">Curriculum</TabsTrigger>
                <TabsTrigger value="instructor">Instructor</TabsTrigger>
              </TabsList>
              
              <TabsContent value="overview" className="space-y-6">
                <Card className="border-0 shadow-lg rounded-2xl">
                  <CardHeader>
                    <CardTitle>What you'll learn</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid md:grid-cols-2 gap-4">
                      {course.whatYouLearn?.length > 0 ? course.whatYouLearn.map((item, index) => (
                        <div key={index} className="flex items-start space-x-3">
                          <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
                          <span className="text-gray-700">{item}</span>
                        </div>
                      )) : (
                        <p className="text-gray-500">Learning objectives will be updated soon.</p>
                      )}
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-lg rounded-2xl">
                  <CardHeader>
                    <CardTitle>Requirements</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {course.requirements?.length > 0 ? course.requirements.map((req, index) => (
                        <li key={index} className="flex items-start space-x-3">
                          <div className="w-2 h-2 bg-gray-400 rounded-full mt-2" />
                          <span className="text-gray-700">{req}</span>
                        </li>
                      )) : (
                        <p className="text-gray-500">No specific requirements.</p>
                      )}
                    </ul>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-lg rounded-2xl">
                  <CardHeader>
                    <CardTitle>Course Description</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-gray-700 leading-relaxed">
                      {course.overview || course.description}
                    </p>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="curriculum">
                <Card className="border-0 shadow-lg rounded-2xl">
                  <CardHeader>
                    <CardTitle>Course Curriculum</CardTitle>
                    <CardDescription>
                      {course.modules?.length || 0} modules • {getTotalDuration()} total duration • {course.totalAssignments || 0} assignments
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {course.modules?.length > 0 ? course.modules.map((module, index) => (
                        <div key={module.id} className="border border-gray-200 rounded-xl">
                          <div className="p-4 bg-gray-50 rounded-t-xl">
                            <div className="flex items-center justify-between">
                              <h3 className="font-semibold text-gray-900">
                                Module {index + 1}: {module.name}
                              </h3>
                              <div className="flex items-center space-x-4 text-sm text-gray-600">
                                <span>{(module.videos?.length || 0) + (module.files?.length || 0) + (module.assignments?.length || 0)} items</span>
                                <span>{module.totalDuration || 0}m</span>
                              </div>
                            </div>
                          </div>
                          <div className="p-4 space-y-3">
                            {/* Videos */}
                            {module.videos?.map((video) => (
                              <div key={video.id} className="flex items-center space-x-3">
                                <Video className="w-4 h-4 text-blue-500" />
                                <span className="flex-1 text-gray-700">{video.title}</span>
                                <span className="text-sm text-gray-500">{video.duration}m</span>
                              </div>
                            ))}
                            {/* Files */}
                            {module.files?.map((file) => (
                              <div key={file.id} className="flex items-center space-x-3">
                                <FileText className="w-4 h-4 text-red-500" />
                                <span className="flex-1 text-gray-700">{file.title}</span>
                                <Download className="w-4 h-4 text-gray-400" />
                              </div>
                            ))}
                            {/* Assignments */}
                            {module.assignments?.map((assignment) => (
                              <div key={assignment.id} className="flex items-center space-x-3">
                                <BookOpen className="w-4 h-4 text-purple-500" />
                                <span className="flex-1 text-gray-700">{assignment.title}</span>
                                <span className="text-sm text-gray-500">Assignment</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )) : (
                        <p className="text-gray-500 text-center py-8">Curriculum will be available soon.</p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="instructor">
                <Card className="border-0 shadow-lg rounded-2xl">
                  <CardHeader>
                    <CardTitle>Meet Your Instructor</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-start space-x-6">
                      <div className="w-24 h-24 bg-gray-200 rounded-full overflow-hidden">
                        {course.instructor?.imagePreview ? (
                          <img 
                            src={course.instructor.imagePreview} 
                            alt={course.instructor.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-blue-500 flex items-center justify-center text-white text-2xl font-bold">
                            {course.instructor?.name?.charAt(0) || 'I'}
                          </div>
                        )}
                      </div>
                      <div className="flex-1">
                        <h3 className="text-xl font-bold text-gray-900 mb-1">
                          {course.instructor?.name || 'Course Instructor'}
                        </h3>
                        <p className="text-blue-600 font-medium mb-3">
                          {course.instructor?.jobTitle || 'Professional Instructor'}
                        </p>
                        <p className="text-gray-700 leading-relaxed">
                          {course.instructor?.description || 'Experienced instructor ready to guide you through this comprehensive course.'}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <Card className="border-0 shadow-lg rounded-2xl sticky top-6">
              <CardContent className="p-6">
                {/* Course Thumbnail */}
                <div className="aspect-video bg-gray-200 rounded-xl overflow-hidden mb-6">
                  {course.thumbnailPreview ? (
                    <img 
                      src={course.thumbnailPreview} 
                      alt={course.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                      <span className="text-white text-xl font-bold">
                        {course.title.split(' ').map(word => word[0]).join('').slice(0, 3)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Price */}
                <div className="text-center mb-6">
                  <div className="text-3xl font-bold text-[#191970] mb-2">{course.price}</div>
                  {course.price === 'Free' && (
                    <Badge className="bg-green-100 text-green-800">Limited Time</Badge>
                  )}
                </div>

                {(paymentStatus || enrollmentStatus) && (
                  <div className="mb-4 text-center">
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
                      {hasApproved && <CheckCircle className="w-3 h-3 mr-1" />}
                      {hasPending && !hasRejected && <Clock className="w-3 h-3 mr-1" />}
                      Status: {
                        hasApproved ? 'Approved' :
                        (paymentStatus === 'rejected') ? 'Payment Rejected' :
                        (enrollmentStatus === 'rejected') ? 'Rejected' :
                        hasPending ? 'Pending' : 'Not Enrolled'
                      }
                    </Badge>
                  </div>
                )}

                {/* Enroll Button */}
                <Button 
                  onClick={handleEnroll}
                  variant={getEnrollButtonVariant() as any}
                  disabled={isEnrollButtonDisabled()}
                  className={`w-full rounded-xl py-3 text-lg font-semibold mb-6 ${
                    isEnrolled || (!user || (!paymentStatus && !hasUserPendingRequest(courseId))) || paymentStatus === 'rejected'
                      ? 'bg-[#191970] hover:bg-[#2a2a7a] text-white'
                      : paymentStatus === 'pending' || hasUserPendingRequest(courseId)
                      ? 'border-orange-300 text-orange-700 hover:bg-orange-50'
                      : 'bg-[#191970] hover:bg-[#2a2a7a] text-white'
                  }`}
                >
                  {getEnrollButtonText()}
                </Button>

                {/* Course Info */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Duration:</span>
                    <span className="font-medium">{getTotalDuration()}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Level:</span>
                    <span className="font-medium">{course.level || 'All Levels'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Certificate:</span>
                    <div className="flex items-center">
                      {course.certificate ? (
                        <CheckCircle className="w-4 h-4 mr-1 text-green-500" />
                      ) : (
                        <X className="w-4 h-4 mr-1 text-red-500" />
                      )}
                      <span className="font-medium">{course.certificate ? 'Yes' : 'No'}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
      
      <PaymentForm
        isOpen={showPaymentForm}
        onClose={handlePaymentClose}
        courseId={courseId}
        courseTitle={course.title}
        coursePrice={course.price}
      />
    </div>
  );
};

export default CourseDetail;
