
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  BookOpen, 
  Clock, 
  Trophy, 
  TrendingUp, 
  PlayCircle,
  CheckCircle,
  Lock,
  Calendar,
  FileText,
  HelpCircle,
  Video,
  Download,
  Share
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import { Course as LegacyCourse } from '@/types/course';
import { Course, useCourseContext } from '@/contexts/CourseContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface DashboardCourse {
  id: string; // Changed from number to string
  title: string;
  progress: number;
  totalSteps: number;
  completedSteps: number;
  nextLesson: string;
  estimatedCompletion: string;
  modules: Course['modules'];
  roadmap: {
    totalWeeks: number;
    weeks: Array<{
      id: number;
      title: string;
      status: 'completed' | 'current' | 'locked';
      steps: Array<{
        id: number;
        title: string;
        status: 'completed' | 'current' | 'locked';
        type: 'lesson' | 'assignment' | 'quiz';
      }>;
    }>;
  };
}

interface Certificate {
  id: string;
  userId: string;
  courseId: string;
  courseName: string;
  userName: string;
  issueDate: string;
  certificateUrl: string;
}

const Dashboard = () => {
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null); // Changed from number to string
  const { user, getUserEnrollments } = useAuth();
  const { courses } = useCourseContext();
  const { toast } = useToast();
  const [enrolledCourses, setEnrolledCourses] = useState<DashboardCourse[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);

  // Helper function to calculate completion based on submissions from Supabase
  const calculateCourseCompletion = async (courseId: string) => {
    const course = courses.find(c => c.id === courseId);
    
    if (!course || !user) return { progress: 0, completedItems: 0, totalItems: 0 };

    // Count total assignments and quizzes
    let totalItems = 0;

    course.modules?.forEach(module => {
      totalItems += (module.assignments?.length || 0) + (module.quizzes?.length || 0);
    });

    // Fetch approved submissions from Supabase
    try {
      const { data: submissions, error } = await supabase
        .from('submissions')
        .select('id, assignment_id, status')
        .eq('user_id', user.id)
        .eq('course_id', courseId)
        .eq('status', 'approved');

      if (error) {
        console.error('Error fetching submissions:', error);
        return { progress: 0, completedItems: 0, totalItems };
      }

      const completedItems = submissions?.length || 0;
      const progress = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

      return { progress, completedItems, totalItems };
    } catch (error) {
      console.error('Error calculating course completion:', error);
      return { progress: 0, completedItems: 0, totalItems };
    }
  };

  // Get user's enrolled courses from both enrollments table and enrollment_requests
  const getUserEnrolledCourses = async () => {
    if (!user) return [];
    
    try {
      // Get from enrollments table
      const { data: enrollments, error } = await supabase
        .from('enrollments')
        .select('course_id')
        .eq('user_id', user.id)
        .eq('status', 'active');
      
      let enrolledCourseIds: string[] = [];
      
      if (!error && enrollments) {
        enrolledCourseIds = enrollments.map(e => e.course_id);
      }
      
      // Fallback to enrollment_requests for backward compatibility
      const requestEnrollments = getUserEnrollments();
      enrolledCourseIds = [...new Set([...enrolledCourseIds, ...requestEnrollments])];
      
      return enrolledCourseIds;
    } catch (error) {
      console.error('Error getting enrolled courses:', error);
      return getUserEnrollments(); // Fallback to old method
    }
  };

  // Check if user completed a certificate-eligible course
  const checkForNewCertificates = () => {
    if (!user) return;

    const existingCertificates = JSON.parse(localStorage.getItem('certificates') || '[]');
    const userCertificates = existingCertificates.filter((cert: Certificate) => cert.userId === user.id);
    
    enrolledCourses.forEach(course => {
      if (course.progress === 100) {
        const originalCourse = courses.find(c => c.id === course.id);
        if (originalCourse?.certificate) {
          // Check if certificate already exists
          const existingCert = userCertificates.find((cert: Certificate) => 
            cert.courseId === course.id && cert.userId === user.id
          );
          
          if (!existingCert) {
            // Show completion message and wait for admin to issue certificate
            console.log(`Course ${course.title} completed! Certificate pending admin approval.`);
          }
        }
      }
    });
  };

  useEffect(() => {
    const loadEnrolledCourses = async () => {
      if (user) {
        const userEnrollments = await getUserEnrolledCourses();
        console.log('User enrollments:', userEnrollments);
        console.log('Available courses:', courses);
        
        // Filter courses to show only enrolled ones with real completion data
        const userCoursesPromises = courses
          .filter(course => userEnrollments.includes(course.id))
          .map(async (course) => {
            const completion = await calculateCourseCompletion(course.id);
            
            return {
              id: course.id, // Keep as string
              title: course.title,
              progress: completion.progress,
              totalSteps: completion.totalItems,
              completedSteps: completion.completedItems,
              nextLesson: course.modules?.[0]?.videos?.[0]?.title || "Start Learning",
              estimatedCompletion: course.duration || "4 weeks",
              modules: course.modules || [],
              roadmap: {
                totalWeeks: 12,
                weeks: course.modules?.map((module, weekIndex) => ({
                  id: weekIndex + 1,
                  title: module.name,
                  status: weekIndex === 0 ? "current" as const : "locked" as const,
                  steps: [
                    ...(module.videos?.map((video, stepIndex) => ({
                      id: stepIndex + 1,
                      title: video.title,
                      status: weekIndex === 0 && stepIndex === 0 ? "current" as const : "locked" as const,
                      type: "lesson" as const
                    })) || []),
                    ...(module.assignments?.map((assignment, stepIndex) => ({
                      id: (module.videos?.length || 0) + stepIndex + 1,
                      title: assignment.title,
                      status: "locked" as const,
                      type: "assignment" as const
                    })) || []),
                    ...(module.quizzes?.map((quiz, stepIndex) => ({
                      id: (module.videos?.length || 0) + (module.assignments?.length || 0) + stepIndex + 1,
                      title: quiz.title,
                      status: "locked" as const,
                      type: "quiz" as const
                    })) || [])
                  ]
                })) || []
              }
            };
          });
        
        const userCourses = await Promise.all(userCoursesPromises);
        setEnrolledCourses(userCourses);
        console.log('Enrolled courses for dashboard:', userCourses);
        
        // Check for new certificates
        checkForNewCertificates();
        
        // Load user's certificates
        const existingCertificates = JSON.parse(localStorage.getItem('certificates') || '[]');
        const userCertificates = existingCertificates.filter((cert: Certificate) => cert.userId === user.id);
        setCertificates(userCertificates);
      }
    };

    loadEnrolledCourses();
  }, [user, courses]);

  const handleCertificateDownload = (certificate: Certificate) => {
    // Use the actual uploaded file instead of generating text
    if (certificate.certificateUrl && certificate.certificateUrl.startsWith('data:')) {
      // Create download link for the uploaded file
      const link = document.createElement('a');
      link.href = certificate.certificateUrl; // This is the data URL of the uploaded file
      link.download = `${certificate.courseName.replace(/\s+/g, '_')}_Certificate`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      toast({
        title: "Certificate Downloaded!",
        description: "Your certificate has been downloaded successfully."
      });
    } else {
      toast({
        title: "Download Error",
        description: "Certificate file not available for download.",
        variant: "destructive"
      });
    }
  };

  const handleCertificateShare = (certificate: Certificate) => {
    const shareText = `I just completed ${certificate.courseName} and earned my certificate! 🎓`;
    const shareUrl = window.location.origin;
    
    if (navigator.share) {
      navigator.share({
        title: 'Course Completion Certificate',
        text: shareText,
        url: shareUrl
      }).catch(() => {
        // Fallback to clipboard
        fallbackShare(shareText, shareUrl);
      });
    } else {
      fallbackShare(shareText, shareUrl);
    }
  };

  const fallbackShare = (shareText: string, shareUrl: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`${shareText} ${shareUrl}`)
        .then(() => {
          toast({
            title: "Copied to clipboard!",
            description: "Certificate details have been copied. You can now paste and share!"
          });
        })
        .catch(() => {
          toast({
            title: "Share manually",
            description: `Copy this: ${shareText} ${shareUrl}`,
          });
        });
    } else {
      toast({
        title: "Share manually",
        description: `Copy this: ${shareText} ${shareUrl}`,
      });
    }
  };

  const stats = [
    {
      title: "Courses Enrolled",
      value: enrolledCourses.length.toString(),
      icon: BookOpen,
      change: `${enrolledCourses.length > 0 ? '+' + enrolledCourses.length : '0'} enrolled`
    },
    {
      title: "Certificates",
      value: certificates.length.toString(),
      icon: Trophy,
      change: certificates.length > 0 ? "Great job!" : "Keep learning!"
    },
    {
      title: "Active Courses",
      value: enrolledCourses.filter(course => course.progress < 100).length.toString(),
      icon: TrendingUp,
      change: "In progress"
    }
  ];

  // Fixed selectedCourseData lookup to use string comparison
  const selectedCourseData = enrolledCourses.find(c => c.id === selectedCourse);
  console.log('Selected course ID:', selectedCourse);
  console.log('Selected course data:', selectedCourseData);

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar onOpenAuth={() => {}} />
        <div className="container mx-auto px-4 py-8">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900 mb-4">Please Sign In</h1>
            <p className="text-gray-600">You need to be signed in to view your dashboard.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar onOpenAuth={() => {}} />
      
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Welcome back, {user.name}!
            </h1>
            <p className="text-gray-600">Continue your learning journey</p>
          </div>
          <div className="flex items-center space-x-4 mt-4 md:mt-0">
            <div className="w-12 h-12 bg-[#191970] rounded-xl flex items-center justify-center">
              <span className="text-white font-bold text-lg">
                {user.name.charAt(0).toUpperCase()}
              </span>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {stats.map((stat, index) => (
            <Card key={index} className="border-0 shadow-md rounded-2xl">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600 mb-1">{stat.title}</p>
                    <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                    <p className="text-xs text-green-600 mt-1">{stat.change}</p>
                  </div>
                  <div className="w-12 h-12 bg-[#191970] rounded-xl flex items-center justify-center">
                    <stat.icon className="w-6 h-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Course Selection */}
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1">
            <Card className="border-0 shadow-lg rounded-2xl">
              <CardHeader>
                <CardTitle className="text-xl font-bold text-gray-900">My Courses</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {enrolledCourses.length === 0 ? (
                  <div className="text-center py-8">
                    <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">No Enrolled Courses</h3>
                    <p className="text-gray-600 mb-4">You haven't enrolled in any courses yet.</p>
                    <Button className="bg-[#191970] hover:bg-[#2a2a7a]">
                      Browse Courses
                    </Button>
                  </div>
                ) : (
                  enrolledCourses.map((course) => (
                    <div 
                      key={course.id}
                      className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                        selectedCourse === course.id 
                          ? 'border-[#191970] bg-blue-50' 
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                      onClick={() => {
                        console.log('Course selected:', course.id, course.title);
                        console.log('Course modules:', course.modules);
                        setSelectedCourse(course.id); // Now using string ID
                      }}
                    >
                      <h3 className="font-semibold text-gray-900 mb-2">{course.title}</h3>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-gray-600">
                          {course.completedSteps}/{course.totalSteps} items completed
                        </span>
                        <Badge variant="secondary" className="rounded-lg">
                          {course.progress}%
                        </Badge>
                      </div>
                      <Progress value={course.progress} className="h-2" />
                      
                      {/* Completion Status */}
                      {course.progress === 100 ? (
                        <div className="mt-3 p-2 bg-green-50 rounded-lg">
                          <p className="text-sm text-green-800 font-medium">
                            🎉 Course Completed! Wait for your certificate.
                          </p>
                        </div>
                      ) : (
                        <div className="mt-3 flex items-center text-sm text-gray-600">
                          <Calendar className="w-4 h-4 mr-1" />
                          {course.estimatedCompletion} remaining
                        </div>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Certificates Section */}
            {certificates.length > 0 && (
              <Card className="border-0 shadow-lg rounded-2xl mt-6">
                <CardHeader>
                  <CardTitle className="text-xl font-bold text-gray-900">My Certificates</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {certificates.map((certificate) => (
                    <div key={certificate.id} className="p-4 rounded-xl border-2 border-yellow-200 bg-yellow-50">
                      <h3 className="font-semibold text-gray-900 mb-2">{certificate.courseName}</h3>
                      <p className="text-sm text-gray-600 mb-3">
                        Issued: {new Date(certificate.issueDate).toLocaleDateString()}
                      </p>
                      <div className="flex space-x-2">
                        <Button
                          size="sm"
                          onClick={() => handleCertificateDownload(certificate)}
                          className="bg-[#191970] hover:bg-[#2a2a7a]"
                        >
                          <Download className="w-4 h-4 mr-1" />
                          Download
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleCertificateShare(certificate)}
                        >
                          <Share className="w-4 h-4 mr-1" />
                          Share
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Course Content View */}
          <div className="lg:col-span-2">
            {selectedCourseData ? (
              <Card className="border-0 shadow-lg rounded-2xl">
                <CardHeader>
                  <CardTitle className="text-xl font-bold text-gray-900">
                    Course Content - {selectedCourseData.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    {selectedCourseData.modules && selectedCourseData.modules.length > 0 ? (
                      selectedCourseData.modules.map((module, moduleIndex) => (
                        <div key={module.id} className="border rounded-xl p-4">
                          <h3 className="font-semibold text-lg text-gray-900 mb-3 flex items-center">
                            <BookOpen className="w-5 h-5 mr-2" />
                            Module {moduleIndex + 1}: {module.name}
                          </h3>
                          
                          <div className="space-y-3">
                            {/* Videos */}
                            {module.videos && module.videos.length > 0 && (
                              <div className="space-y-2">
                                <h4 className="text-sm font-medium text-gray-600 mb-2">Videos</h4>
                                {module.videos.map((video, index) => (
                                  <div key={video.id} className="flex items-center justify-between p-3 rounded-lg bg-blue-50 border border-blue-100">
                                    <div className="flex items-center space-x-3">
                                      <Video className="w-4 h-4 text-blue-600" />
                                      <span className="text-sm text-gray-700">{video.title}</span>
                                    </div>
                                    {video.isLocked ? (
                                      <Lock className="w-4 h-4 text-gray-400" />
                                    ) : (
                                      <PlayCircle className="w-4 h-4 text-green-600" />
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                            
                            {/* Assignments */}
                            {module.assignments && module.assignments.length > 0 && (
                              <div className="space-y-2">
                                <h4 className="text-sm font-medium text-gray-600 mb-2">Assignments</h4>
                                {module.assignments.map((assignment) => (
                                  <div key={assignment.id} className="flex items-center justify-between p-3 rounded-lg bg-purple-50 border border-purple-100">
                                    <div className="flex items-center space-x-3">
                                      <FileText className="w-4 h-4 text-purple-600" />
                                      <span className="text-sm text-gray-700">{assignment.title}</span>
                                    </div>
                                    {assignment.isLocked ? (
                                      <Lock className="w-4 h-4 text-gray-400" />
                                    ) : (
                                      <CheckCircle className="w-4 h-4 text-green-600" />
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                            
                            {/* Quizzes */}
                            {module.quizzes && module.quizzes.length > 0 && (
                              <div className="space-y-2">
                                <h4 className="text-sm font-medium text-gray-600 mb-2">Quizzes</h4>
                                {module.quizzes.map((quiz) => (
                                  <div key={quiz.id} className="flex items-center justify-between p-3 rounded-lg bg-orange-50 border border-orange-100">
                                    <div className="flex items-center space-x-3">
                                      <HelpCircle className="w-4 h-4 text-orange-600" />
                                      <span className="text-sm text-gray-700">{quiz.title}</span>
                                    </div>
                                    {quiz.isLocked ? (
                                      <Lock className="w-4 h-4 text-gray-400" />
                                    ) : (
                                      <CheckCircle className="w-4 h-4 text-green-600" />
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8">
                        <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">No Content Available</h3>
                        <p className="text-gray-600">This course doesn't have any modules yet.</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-0 shadow-lg rounded-2xl h-full">
                <CardContent className="flex items-center justify-center h-full p-8">
                  <div className="text-center">
                    <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                      {enrolledCourses.length === 0 ? 'No Courses Yet' : 'Select a Course'}
                    </h3>
                    <p className="text-gray-600">
                      {enrolledCourses.length === 0 
                        ? 'Enroll in courses to see your learning content here'
                        : 'Choose a course from the left to view your course content'
                      }
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
