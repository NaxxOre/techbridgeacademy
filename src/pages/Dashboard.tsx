import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  BookOpen,
  TrendingUp,
  PlayCircle,
  CheckCircle,
  Lock,
  Calendar,
  FileText,
  HelpCircle,
  Video,
  Download,
  Maximize2
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import { Course, useCourseContext } from '@/contexts/CourseContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

type Panel = 'courses' | 'certificates';

interface DashboardCourse {
  id: string;
  title: string;
  progress: number;
  totalSteps: number;
  completedSteps: number;
  nextLesson: string;
  estimatedCompletion: string;
  modules: Course['modules'];
}

type DbCertificate = {
  id: string;
  user_id: string;
  course_id: string;
  course_name: string;
  user_name: string;
  issue_date: string;
  image_path: string;
  image_url: string | null; // public URL if bucket is public
};

const Dashboard = () => {
  const [activePanel, setActivePanel] = useState<Panel>('courses');
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const { user, getUserEnrollments } = useAuth();
  const { courses } = useCourseContext();
  const { toast } = useToast();
  const [enrolledCourses, setEnrolledCourses] = useState<DashboardCourse[]>([]);
  const [certificates, setCertificates] = useState<DbCertificate[]>([]);
  const [courseHasCert, setCourseHasCert] = useState<Record<string, boolean>>({});

  // ----- Helpers -----

  const calculateCourseCompletion = async (courseId: string) => {
    const course = courses.find((c) => c.id === courseId);
    if (!course || !user) return { progress: 0, completedItems: 0, totalItems: 0 };

    let totalItems = 0;
    course.modules?.forEach((m) => {
      totalItems += (m.assignments?.length || 0) + (m.quizzes?.length || 0);
    });

    try {
      const { data: submissions, error } = await supabase
        .from('submissions')
        .select('id')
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
    } catch (err) {
      console.error('Error calculating course completion:', err);
      return { progress: 0, completedItems: 0, totalItems };
    }
  };

  const getUserEnrolledCourses = async () => {
    if (!user) return [];
    try {
      const { data: enrollments, error } = await supabase
        .from('enrollments')
        .select('course_id')
        .eq('user_id', user.id)
        .eq('status', 'active');

      let ids: string[] = [];
      if (!error && enrollments) ids = enrollments.map((e) => e.course_id);

      // also include old enrollment_requests fallback
      const legacy = getUserEnrollments();
      return [...new Set([...ids, ...legacy])];
    } catch (err) {
      console.error('getUserEnrolledCourses', err);
      return getUserEnrollments();
    }
  };

  const loadCertificates = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from('certificates')
      .select('*')
      .eq('user_id', user.id)
      .order('issue_date', { ascending: false });

    if (error) {
      console.error('loadCertificates', error);
      setCertificates([]);
      return;
    }

    setCertificates((data || []) as DbCertificate[]);
    const map: Record<string, boolean> = {};
    (data || []).forEach((c) => {
      map[c.course_id] = true;
    });
    setCourseHasCert(map);
  };

  useEffect(() => {
    const boot = async () => {
      if (!user) return;

      const userEnrollments = await getUserEnrolledCourses();

      const userCourses = await Promise.all(
        courses
          .filter((c) => userEnrollments.includes(c.id))
          .map(async (c) => {
            const completion = await calculateCourseCompletion(c.id);
            return {
              id: c.id,
              title: c.title,
              progress: completion.progress,
              totalSteps: completion.totalItems,
              completedSteps: completion.completedItems,
              nextLesson: c.modules?.[0]?.videos?.[0]?.title || 'Start Learning',
              estimatedCompletion: c.duration || '4 weeks',
              modules: c.modules || []
            } as DashboardCourse;
          })
      );

      setEnrolledCourses(userCourses);
      await loadCertificates();
    };

    void boot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, courses]);

  const handleCertificateDownload = async (cert: DbCertificate) => {
    try {
      if (cert.image_path) {
        const { data, error } = await supabase.storage
          .from('certificates')
          .download(cert.image_path);
        if (error) throw error;

        const blob = data;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const ext = cert.image_path.split('.').pop() || 'png';
        a.download = `${cert.course_name.replace(/\s+/g, '_')}_Certificate.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        toast({ title: 'Certificate Downloaded!' });
        return;
      }

      if (cert.image_url) {
        const a = document.createElement('a');
        a.href = cert.image_url;
        a.download = `${cert.course_name.replace(/\s+/g, '_')}_Certificate`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast({ title: 'Certificate Downloaded!' });
        return;
      }

      throw new Error('No file path or URL found.');
    } catch (err: any) {
      console.error(err);
      toast({
        title: 'Download failed',
        description: err.message || 'Could not download the certificate.',
        variant: 'destructive'
      });
    }
  };

  const stats = [
    {
      title: 'Courses Enrolled',
      value: enrolledCourses.length.toString(),
      icon: BookOpen,
      change: `${enrolledCourses.length > 0 ? '+' + enrolledCourses.length : '0'} enrolled`
    },
    {
      title: 'Certificates',
      value: certificates.length.toString(),
      icon: TrendingUp,
      change: certificates.length > 0 ? 'Great job!' : 'Keep learning!'
    },
    {
      title: 'Active Courses',
      value: enrolledCourses.filter((c) => c.progress < 100).length.toString(),
      icon: TrendingUp,
      change: 'In progress'
    }
  ];

  const selectedCourseData = enrolledCourses.find((c) => c.id === selectedCourse);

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
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Welcome back, {user.name}!</h1>
            <p className="text-gray-600">Continue your learning journey</p>
          </div>
          <div className="flex items-center space-x-4 mt-4 md:mt-0">
            <div className="w-12 h-12 bg-[#191970] rounded-xl flex items-center justify-center">
              <span className="text-white font-bold text-lg">{user.name.charAt(0).toUpperCase()}</span>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {stats.map((s, i) => (
            <Card key={i} className="border-0 shadow-md rounded-2xl">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600 mb-1">{s.title}</p>
                    <p className="text-2xl font-bold text-gray-900">{s.value}</p>
                    <p className="text-xs text-green-600 mt-1">{s.change}</p>
                  </div>
                  <div className="w-12 h-12 bg-[#191970] rounded-xl flex items-center justify-center">
                    <s.icon className="w-6 h-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Panel Switcher */}
        <div className="mb-6">
          <div className="inline-flex rounded-xl border bg-white shadow-sm overflow-hidden">
            <button
              className={`px-4 py-2 text-sm font-medium ${
                activePanel === 'courses' ? 'bg-[#191970] text-white' : 'text-gray-700 hover:bg-gray-100'
              }`}
              onClick={() => setActivePanel('courses')}
            >
              Courses
            </button>
            <button
              className={`px-4 py-2 text-sm font-medium ${
                activePanel === 'certificates' ? 'bg-[#191970] text-white' : 'text-gray-700 hover:bg-gray-100'
              }`}
              onClick={() => setActivePanel('certificates')}
            >
              Certificates
            </button>
          </div>
        </div>

        {/* COURSES PANEL */}
        {activePanel === 'courses' && (
          <div className="grid lg:grid-cols-3 gap-8">
            {/* Left column: My Courses */}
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
                      {/* Browse Courses now links to /courses */}
                      <Link to="/courses">
  <Button className="bg-[#191970] hover:bg-[#2a2a7a]">Browse Courses</Button>
</Link>

                    </div>
                  ) : (
                    enrolledCourses.map((course) => (
                      <div
                        key={course.id}
                        className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                          selectedCourse === course.id ? 'border-[#191970] bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                        }`}
                        onClick={() => setSelectedCourse(course.id)}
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
                          <div className="mt-3 p-2 rounded-lg bg-green-50">
                            <p className="text-sm font-medium text-green-800">
                              {courseHasCert[course.id]
                                ? '🎉 The instructor issued the certificate for this course.You can check it in the Certificates panel.'
                                : '🎉Course completed! The certificate, if applicable, will be delivered shortly after the instructor has issued it.'}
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
            </div>

            {/* Right column: Course Content */}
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
                                  {module.videos.map((video) => (
                                    <div
                                      key={video.id}
                                      className="flex items-center justify-between p-3 rounded-lg bg-blue-50 border border-blue-100"
                                    >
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
                                    <div
                                      key={assignment.id}
                                      className="flex items-center justify-between p-3 rounded-lg bg-purple-50 border border-purple-100"
                                    >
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
                                    <div
                                      key={quiz.id}
                                      className="flex items-center justify-between p-3 rounded-lg bg-orange-50 border border-orange-100"
                                    >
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
                          : 'Choose a course from the left to view your course content'}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )}

        {/* CERTIFICATES PANEL */}
        {activePanel === 'certificates' && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {certificates.length === 0 ? (
              <Card className="border-0 shadow-lg rounded-2xl">
                <CardContent className="p-8 text-center">
                  <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No certificates yet</h3>
                  <p className="text-gray-600">Complete a certificate course to see it here.</p>
                </CardContent>
              </Card>
            ) : (
              certificates.map((cert) => (
                <Card key={cert.id} className="border-0 shadow-lg rounded-2xl">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base font-semibold">{cert.course_name}</CardTitle>
                      <span className="text-xs text-gray-500">
                        Issued: {new Date(cert.issue_date).toLocaleDateString()}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="rounded-lg overflow-hidden border">
                      <img
                        src={cert.image_url ?? ''}
                        alt={`${cert.course_name} certificate`}
                        className="w-full object-cover max-h-64"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="bg-[#191970] hover:bg-[#2a2a7a]"
                        onClick={() => handleCertificateDownload(cert)}
                      >
                        <Download className="w-4 h-4 mr-1" />
                        Download
                      </Button>
                      {cert.image_url && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => window.open(cert.image_url!, '_blank')}
                        >
                          <Maximize2 className="w-4 h-4 mr-1" />
                          View Full Size
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
