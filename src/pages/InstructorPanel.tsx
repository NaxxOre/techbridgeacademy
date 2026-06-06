import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useCourseContext } from '@/contexts/CourseContext';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { ArrowLeft, BookOpen, CheckCircle, Clock, Users, Trophy, Award, Gift, FileText, Eye, Download, Link as LinkIcon, Filter } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

type DbStatus = 'pending' | 'approved' | 'rejected' | string;

interface Submission {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  courseId: string;
  courseName: string;
  assignmentId: string;
  assignmentTitle: string;
  type: 'assignment' | 'quiz';
  submittedAt: string;
  status: DbStatus;
  feedback?: string;
  score?: number;
  fileUrl?: string;
  fileName?: string;
  linkUrl?: string;
  content?: string;
}

interface UserProgress {
  userId: string;
  userName: string;
  userEmail: string;
  courseId: string;
  courseName: string;
  totalItems: number;
  completedItems: number;
  progress: number;
  certificateEligible: boolean;
  certificateIssued: boolean;
  hasCertificate: boolean;
}

const InstructorPanel = () => {
  const { user, getInstructorCourses, getEnrollmentRequests } = useAuth();
  const { courses } = useCourseContext();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [instructorCourseIds, setInstructorCourseIds] = useState<string[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [userProgress, setUserProgress] = useState<UserProgress[]>([]);
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCourse, setSelectedCourse] = useState<string>('all');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const courseIds = await getInstructorCourses();
      setInstructorCourseIds(courseIds);
      await loadSubmissions(courseIds);
      await loadCompletion(courseIds);
      setLoading(false);
    };
    void load();
  }, [getInstructorCourses]);

  const loadSubmissions = async (courseIds: string[]) => {
    if (courseIds.length === 0) {
      setSubmissions([]);
      return;
    }
    const { data, error } = await supabase
      .from('submissions')
      .select('*, users!inner(name, email)')
      .in('course_id', courseIds)
      .order('submitted_at', { ascending: false });

    if (error) {
      console.error('loadSubmissions error:', error);
      toast({ title: 'Error', description: 'Failed to load submissions.', variant: 'destructive' });
      return;
    }

    const transformed: Submission[] = (data || []).map((sub: any) => {
      const sd = sub.submission_data || {};
      return {
        id: sub.id,
        userId: sub.user_id,
        userName: sub.users?.name || 'Unknown User',
        userEmail: sub.users?.email || 'unknown@email.com',
        courseId: sub.course_id,
        courseName: sd.courseName || 'Course',
        assignmentId: sub.assignment_id,
        assignmentTitle: sd.assignmentTitle || (sub.type === 'quiz' ? 'Quiz' : 'Assignment'),
        type: sub.type,
        submittedAt: sub.submitted_at,
        status: sub.status,
        feedback: sub.feedback ?? undefined,
        score: sub.score ?? undefined,
        fileUrl: sd.file_url,
        fileName: sd.file_name,
        linkUrl: sd.link_url || null,
        content: sd.text || sd.description || sd.content || '',
      };
    });

    setSubmissions(transformed);
  };

  const loadCompletion = async (courseIds: string[]) => {
    const enrollmentRequests = getEnrollmentRequests();
    const approvedEnrollments = enrollmentRequests.filter((req) => req.status === 'approved' && courseIds.includes(req.courseId));

    const allCerts = await fetchAllCertificates();
    const rows: UserProgress[] = [];

    for (const enrollment of approvedEnrollments) {
      const course = courses.find((c) => c.id === enrollment.courseId);
      if (!course) continue;

      let totalItems = 0;
      course.modules?.forEach((m) => {
        totalItems += (m.assignments?.length || 0) + (m.quizzes?.length || 0);
      });

      const { data: subs, error } = await supabase
        .from('submissions')
        .select('id')
        .eq('user_id', enrollment.userId)
        .eq('course_id', enrollment.courseId)
        .eq('status', 'approved');

      if (error) {
        console.error('Error fetching submissions:', error);
        continue;
      }

      const completedItems = subs?.length || 0;
      const progress = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
      const certificateEligible = progress === 100 && !!course.certificate;
      const certificateIssued = allCerts.some(
        (c: any) => c.user_id === enrollment.userId && c.course_id === enrollment.courseId
      );

      rows.push({
        userId: enrollment.userId,
        userName: enrollment.userName,
        userEmail: enrollment.userEmail,
        courseId: enrollment.courseId,
        courseName: enrollment.courseTitle,
        totalItems,
        completedItems,
        progress,
        certificateEligible,
        certificateIssued,
        hasCertificate: !!course.certificate,
      });
    }

    setUserProgress(rows);
  };

  const fetchAllCertificates = async (): Promise<any[]> => {
    if (!user) return [];
    try {
      const response = await fetch(`/api/certificates?scope=admin&userId=${user.id}&userEmail=${user.email}`);
      const body = await response.json();
      return body.certificates || [];
    } catch (error) {
      console.error('Error fetching certificates:', error);
      return [];
    }
  };

  const myCourses = useMemo(() => courses.filter((c) => instructorCourseIds.includes(c.id)), [courses, instructorCourseIds]);

  const stats = {
    totalEnrolled: userProgress.length,
    completedCourses: userProgress.filter((p) => p.progress === 100).length,
    certificatesEligible: userProgress.filter((p) => p.certificateEligible && !p.certificateIssued).length,
    certificatesIssued: userProgress.filter((p) => p.certificateIssued).length,
    averageProgress: userProgress.length > 0 ? Math.round(userProgress.reduce((sum, p) => sum + p.progress, 0) / userProgress.length) : 0,
  };

  if (!user || user.role !== 'instructor') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="p-6 sm:p-8 text-center max-w-md w-full">
          <CardContent>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4">Access Denied</h2>
            <p className="text-gray-600 text-sm sm:text-base">You need instructor privileges to access this page.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const renderStatusBadge = (status: string) => {
    const cls =
      status === 'approved'
        ? 'bg-green-100 text-green-800'
        : status === 'rejected'
        ? 'bg-red-100 text-red-800'
        : 'bg-yellow-100 text-yellow-800';
    const Icon = status === 'approved' ? CheckCircle : status === 'rejected' ? Clock : Clock;
    return (
      <Badge className={`text-xs rounded-lg ${cls}`}>
        <Icon className="w-4 h-4" />
        <span className="ml-1 capitalize">{status}</span>
      </Badge>
    );
  };

  const downloadFile = async (fileUrl: string, fileName: string) => {
    try {
      const resp = await fetch(fileUrl);
      const blob = await resp.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (e) {
      console.error(e);
      toast({ title: 'Download Error', description: 'Failed to download file.', variant: 'destructive' });
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-4 sm:py-8">
        <div className="mb-6 sm:mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Instructor Panel</h1>
              <p className="text-gray-600 text-sm sm:text-base">View submissions and track completion for your assigned courses</p>
            </div>
            <Button variant="outline" onClick={() => navigate('/courses')} className="rounded-xl w-full sm:w-auto">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Courses
            </Button>
          </div>
        </div>

        {/* Assigned Courses */}
        <Card className="border-0 shadow-lg rounded-2xl mb-6">
          <CardHeader>
            <CardTitle className="text-xl font-bold text-gray-900">My Assigned Courses</CardTitle>
            <CardDescription>Courses you are mapped to as an instructor</CardDescription>
          </CardHeader>
          <CardContent>
            {myCourses.length === 0 ? (
              <div className="text-center py-4">
                <BookOpen className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-500">No courses assigned yet. Contact admin for course assignments.</p>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {myCourses.map((c) => (
                  <Badge key={c.id} className="bg-blue-100 text-blue-800 rounded-lg px-3 py-1 text-sm">
                    <BookOpen className="w-3 h-3 mr-1" />
                    {c.title}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Tabs defaultValue="submissions" className="space-y-4 sm:space-y-6">
          <TabsList className="bg-white rounded-2xl p-1 shadow-sm">
            <TabsTrigger value="submissions" className="rounded-xl text-sm px-4">
              <FileText className="w-4 h-4 mr-2" />
              Submissions
            </TabsTrigger>
            <TabsTrigger value="completion" className="rounded-xl text-sm px-4">
              <Trophy className="w-4 h-4 mr-2" />
              Completion
            </TabsTrigger>
          </TabsList>

          {/* Submissions Tab */}
          <TabsContent value="submissions">
            <Card className="border-0 shadow-lg rounded-2xl">
              <CardHeader>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div>
                    <CardTitle className="text-xl font-bold text-gray-900">Submissions</CardTitle>
                    <CardDescription>Submissions from students enrolled in your courses (view only)</CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Filter className="w-4 h-4 text-gray-500" />
                    <select
                      value={selectedCourse}
                      onChange={(e) => setSelectedCourse(e.target.value)}
                      className="border rounded-xl px-3 py-1.5 text-sm bg-white"
                    >
                      <option value="all">All Courses</option>
                      {myCourses.map((c) => (
                        <option key={c.id} value={c.id}>{c.title}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <p className="text-gray-500">Loading...</p>
                ) : (selectedCourse === 'all' ? submissions : submissions.filter((s) => s.courseId === selectedCourse)).length === 0 ? (
                  <div className="text-center py-8">
                    <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No submissions found for {selectedCourse === 'all' ? 'your courses' : 'this course'}.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(selectedCourse === 'all' ? submissions : submissions.filter((s) => s.courseId === selectedCourse)).map((s) => (
                      <Card key={s.id} className="border border-gray-200 rounded-xl">
                        <CardContent className="p-4">
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                            <div className="flex-1">
                              <div className="mb-2">
                                <h4 className="font-semibold text-gray-900">{s.userName}</h4>
                                <p className="text-sm text-gray-600">{s.userEmail}</p>
                              </div>
                              <div className="mb-2">
                                <p className="text-sm font-medium text-gray-700">{s.courseName}</p>
                                <p className="text-sm text-gray-600">{s.assignmentTitle}</p>
                                <p className="text-xs text-gray-500 mt-1">Submitted: {new Date(s.submittedAt).toLocaleString()}</p>
                              </div>
                              <div className="flex items-center gap-2">
                                {renderStatusBadge(s.status)}
                                <Badge className="bg-blue-100 text-blue-800 text-xs rounded-lg">{s.type}</Badge>
                                {typeof s.score === 'number' && s.type === 'quiz' && (
                                  <Badge className="bg-purple-100 text-purple-800 text-xs rounded-lg">Score: {s.score}%</Badge>
                                )}
                              </div>
                            </div>
                            <div className="flex gap-2">
                              {s.linkUrl && (
                                <Button size="sm" variant="outline" onClick={() => window.open(s.linkUrl!, '_blank')} className="rounded-xl">
                                  <LinkIcon className="w-4 h-4 mr-1" />
                                  Open Link
                                </Button>
                              )}
                              {s.fileUrl && (
                                <Button size="sm" variant="outline" onClick={() => downloadFile(s.fileUrl!, s.fileName || 'attachment')} className="rounded-xl">
                                  <Download className="w-4 h-4 mr-1" />
                                  Download
                                </Button>
                              )}
                              <Button size="sm" variant="outline" onClick={() => setSelectedSubmission(s)} className="rounded-xl">
                                <Eye className="w-4 h-4 mr-1" />
                                View
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Completion Tab */}
          <TabsContent value="completion">
            <Card className="border-0 shadow-lg rounded-2xl">
              <CardHeader>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div>
                    <CardTitle className="text-xl font-bold text-gray-900">Course Completion Tracker</CardTitle>
                    <CardDescription>Monitor student progress for your courses. Certificate issuance is handled by admin.</CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Filter className="w-4 h-4 text-gray-500" />
                    <select
                      value={selectedCourse}
                      onChange={(e) => setSelectedCourse(e.target.value)}
                      className="border rounded-xl px-3 py-1.5 text-sm bg-white"
                    >
                      <option value="all">All Courses</option>
                      {myCourses.map((c) => (
                        <option key={c.id} value={c.id}>{c.title}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {/* Stats */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
                  <StatCard title="Total Enrolled" value={selectedCourse === 'all' ? stats.totalEnrolled : userProgress.filter((p) => p.courseId === selectedCourse).length} icon={<Users className="w-8 h-8 text-blue-600" />} />
                  <StatCard title="Completed" value={selectedCourse === 'all' ? stats.completedCourses : userProgress.filter((p) => p.courseId === selectedCourse && p.progress === 100).length} icon={<CheckCircle className="w-8 h-8 text-green-600" />} />
                  <StatCard title="Pending Certificates" value={selectedCourse === 'all' ? stats.certificatesEligible : userProgress.filter((p) => p.courseId === selectedCourse && p.certificateEligible && !p.certificateIssued).length} icon={<Award className="w-8 h-8 text-orange-600" />} />
                  <StatCard title="Certificates Issued" value={selectedCourse === 'all' ? stats.certificatesIssued : userProgress.filter((p) => p.courseId === selectedCourse && p.certificateIssued).length} icon={<Gift className="w-8 h-8 text-purple-600" />} />
                  <StatCard title="Avg Progress" value={`${selectedCourse === 'all' ? stats.averageProgress : (userProgress.filter((p) => p.courseId === selectedCourse).reduce((sum, p) => sum + p.progress, 0) / (userProgress.filter((p) => p.courseId === selectedCourse).length || 1))}%`} icon={<Trophy className="w-8 h-8 text-yellow-600" />} />
                </div>

                {loading ? (
                  <p className="text-gray-500">Loading...</p>
                ) : (selectedCourse === 'all' ? userProgress : userProgress.filter((p) => p.courseId === selectedCourse)).length === 0 ? (
                  <div className="text-center py-8">
                    <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No enrollment data found for {selectedCourse === 'all' ? 'your courses' : 'this course'}.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(selectedCourse === 'all' ? userProgress : userProgress.filter((p) => p.courseId === selectedCourse)).map((p) => (
                      <Card key={`${p.userId}-${p.courseId}`} className="border border-gray-200 rounded-xl">
                        <CardContent className="p-4">
                          <div className="flex flex-col md:flex-row md:items-center justify-between space-y-3 md:space-y-0">
                            <div className="flex-1">
                              <div className="mb-2">
                                <h4 className="font-semibold text-gray-900">{p.userName}</h4>
                                <p className="text-sm text-gray-600">{p.userEmail}</p>
                              </div>
                              <div className="mb-2">
                                <p className="text-sm font-medium text-gray-700 mb-1">{p.courseName}</p>
                                <div className="flex items-center space-x-2">
                                  <Progress value={p.progress} className="flex-1 h-2" />
                                  <span className="text-sm font-medium text-gray-600 min-w-[3rem]">{p.progress}%</span>
                                </div>
                              </div>
                              <div className="flex items-center space-x-4 text-sm text-gray-600">
                                <span>{p.completedItems}/{p.totalItems} items completed</span>
                                <Badge className={p.hasCertificate ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                                  {p.hasCertificate ? (
                                    <>
                                      <Award className="w-3 h-3 mr-1" />
                                      Certificate Available
                                    </>
                                  ) : (
                                    'No Certificate'
                                  )}
                                </Badge>
                              </div>
                            </div>
                            <div className="flex flex-col items-end space-y-2">
                              <Badge className={p.progress === 100 ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}>
                                {p.progress === 100 ? (
                                  <>
                                    <CheckCircle className="w-3 h-3 mr-1" />
                                    Completed
                                  </>
                                ) : (
                                  <>
                                    <Clock className="w-3 h-3 mr-1" />
                                    In Progress
                                  </>
                                )}
                              </Badge>
                              {p.certificateIssued && (
                                <Badge className="bg-purple-100 text-purple-800">
                                  <Award className="w-3 h-3 mr-1" />
                                  Certificate Issued
                                </Badge>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* View Modal (read-only) */}
      {selectedSubmission && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle>View Submission</CardTitle>
              <CardDescription>{selectedSubmission.type === 'quiz' ? 'Quiz' : 'Assignment'}: {selectedSubmission.assignmentTitle}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-semibold mb-2">Student Information</h4>
                <p><strong>Name:</strong> {selectedSubmission.userName}</p>
                <p><strong>Username:</strong> {selectedSubmission.userEmail}</p>
                <p><strong>Course:</strong> {selectedSubmission.courseName}</p>
                <p><strong>Submitted:</strong> {new Date(selectedSubmission.submittedAt).toLocaleString()}</p>
                <p><strong>Status:</strong> {selectedSubmission.status}</p>
                {selectedSubmission.feedback && <p><strong>Feedback:</strong> {selectedSubmission.feedback}</p>}
                {typeof selectedSubmission.score === 'number' && (
                  <p><strong>Score:</strong> {selectedSubmission.score}%</p>
                )}
              </div>

              {selectedSubmission.type === 'assignment' && (
                <div>
                  <h4 className="font-semibold mb-2">Student Response</h4>
                  <div className="p-3 bg-gray-50 rounded-lg whitespace-pre-wrap">{selectedSubmission.content || 'No text provided'}</div>
                  {selectedSubmission.linkUrl && (
                    <div className="mt-3">
                      <Button variant="outline" className="rounded-xl" onClick={() => window.open(selectedSubmission.linkUrl!, '_blank')}>
                        <LinkIcon className="w-4 h-4 mr-1" />
                        Open Submitted Link
                      </Button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setSelectedSubmission(null)} className="rounded-xl">
                  Close
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

const StatCard = ({ title, value, icon }: { title: string; value: number | string; icon: React.ReactNode }) => (
  <Card className="border border-gray-200 rounded-xl">
    <CardContent className="p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
        </div>
        {icon}
      </div>
    </CardContent>
  </Card>
);

export default InstructorPanel;
