import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trophy, Users, BookOpen, CheckCircle, Clock, Award, Gift } from 'lucide-react';
import { useCourseContext } from '@/contexts/CourseContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import CertificateUploadDialog from './CertificateUploadDialog';
import { supabase } from '@/integrations/supabase/client';
import { notifyAdminTelegram } from '@/lib/telegramNotifications';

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

type DbCertificate = {
  id: string;
  user_id: string;
  course_id: string;
  course_name: string;
  user_name: string;
  issue_date: string;
  image_path: string;
  image_url: string | null;
  issued_by: string | null;
};

const CompletionTracker = () => {
  const { courses } = useCourseContext();
  const { getEnrollmentRequests, user } = useAuth();
  const { toast } = useToast();

  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [selectedCertificateFilter, setSelectedCertificateFilter] = useState<string>('all');
  const [userProgress, setUserProgress] = useState<UserProgress[]>([]);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedUserProgress, setSelectedUserProgress] = useState<UserProgress | null>(null);

  useEffect(() => {
    void calculateUserProgress();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courses, selectedCourse, selectedCertificateFilter]);

  /** ---- helpers ---- */

  const fetchAllCertificates = async (): Promise<DbCertificate[]> => {
    const { data, error } = await supabase.from('certificates').select('*');
    if (error) {
      console.error('Error fetching certificates:', error);
      return [];
    }
    return (data || []) as DbCertificate[];
  };

  const calculateUserProgress = async () => {
    const enrollmentRequests = getEnrollmentRequests();
    const approvedEnrollments = enrollmentRequests.filter((req) => req.status === 'approved');

    const allCerts = await fetchAllCertificates();
    const rows: UserProgress[] = [];

    for (const enrollment of approvedEnrollments) {
      const course = courses.find((c) => c.id === enrollment.courseId);
      if (!course) continue;

      // course filter
      if (selectedCourse !== 'all' && course.id !== selectedCourse) continue;
      // certificate filter
      if (selectedCertificateFilter === 'certificate' && !course.certificate) continue;
      if (selectedCertificateFilter === 'non-certificate' && course.certificate) continue;

      // total items (assignments + quizzes)
      let totalItems = 0;
      course.modules?.forEach((m) => {
        totalItems += (m.assignments?.length || 0) + (m.quizzes?.length || 0);
      });

      // approved submissions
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
        (c) => c.user_id === enrollment.userId && c.course_id === enrollment.courseId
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

  const issueCertificate = (row: UserProgress) => {
    setSelectedUserProgress(row);
    setUploadDialogOpen(true);
  };

  const handleCertificateUpload = async (file: File) => {
    if (!selectedUserProgress || !user) return;

    try {
      // 1) Upload to Storage (bucket: certificates)
      const ext = file.name.split('.').pop() || 'png';
      const path = `${selectedUserProgress.userId}/${selectedUserProgress.courseId}/certificate.${ext}`;

      // upsert behavior
      await supabase.storage.from('certificates').remove([path]).catch(() => {});
      const { error: uploadErr } = await supabase.storage
        .from('certificates')
        .upload(path, file, {
          upsert: true,
          contentType: file.type || 'image/png',
          cacheControl: '3600',
        });
      if (uploadErr) throw uploadErr;

      // 2) Public URL (use createSignedUrl if bucket is private)
      const { data: pub } = supabase.storage.from('certificates').getPublicUrl(path);
      const imageUrl = pub.publicUrl;

      // 3) Insert certificate row (unique per user+course)
      const { data: certRow, error: insertErr } = await supabase
        .from('certificates')
        .insert({
          user_id: selectedUserProgress.userId,
          course_id: selectedUserProgress.courseId,
          course_name: selectedUserProgress.courseName,
          user_name: selectedUserProgress.userName,
          image_path: path,
          image_url: imageUrl,
          issued_by: user.id,
        })
        .select('id')
        .single();
      if (insertErr) throw insertErr;

      if (certRow?.id) {
        void notifyAdminTelegram({
          type: 'certificate_issued',
          certificateId: certRow.id,
        });
      }

      toast({
        title: 'Certificate Issued!',
        description: `Issued to ${selectedUserProgress.userName} for ${selectedUserProgress.courseName}.`,
      });

      setUploadDialogOpen(false);
      setSelectedUserProgress(null);
      await calculateUserProgress();
    } catch (e: any) {
      console.error(e);
      toast({
        title: 'Issue failed',
        description: e.message || 'Unable to issue certificate right now.',
        variant: 'destructive',
      });
    }
  };

  /** ---- UI helpers ---- */

  const stats = {
    totalEnrolled: userProgress.length,
    completedCourses: userProgress.filter((p) => p.progress === 100).length,
    certificatesEligible: userProgress.filter((p) => p.certificateEligible && !p.certificateIssued).length,
    certificatesIssued: userProgress.filter((p) => p.certificateIssued).length,
    averageProgress:
      userProgress.length > 0
        ? Math.round(userProgress.reduce((sum, p) => sum + p.progress, 0) / userProgress.length)
        : 0,
  };

  const getProgressColor = (progress: number) => {
    if (progress === 100) return 'bg-green-100 text-green-800';
    if (progress >= 75) return 'bg-blue-100 text-blue-800';
    if (progress >= 50) return 'bg-yellow-100 text-yellow-800';
    return 'bg-gray-100 text-gray-800';
  };

  const filtered = userProgress; // already filtered during calculation

  return (
    <div className="space-y-6">
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">Course Completion Tracker</CardTitle>
          <CardDescription>Monitor student progress and issue certificates</CardDescription>
        </CardHeader>

        <CardContent>
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            <StatCard title="Total Enrolled" value={stats.totalEnrolled} icon={<Users className="w-8 h-8 text-blue-600" />} />
            <StatCard title="Completed" value={stats.completedCourses} icon={<CheckCircle className="w-8 h-8 text-green-600" />} />
            <StatCard title="Pending Certificates" value={stats.certificatesEligible} icon={<Award className="w-8 h-8 text-orange-600" />} />
            <StatCard title="Certificates Issued" value={stats.certificatesIssued} icon={<Gift className="w-8 h-8 text-purple-600" />} />
            <StatCard title="Avg Progress" value={`${stats.averageProgress}%`} icon={<Trophy className="w-8 h-8 text-yellow-600" />} />
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Course</label>
              <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                <SelectTrigger className="w-full rounded-xl border border-gray-300 bg-white">
                  <SelectValue placeholder="Select a course" />
                </SelectTrigger>
                <SelectContent className="bg-white border border-gray-300 rounded-xl shadow-lg z-[1000] max-h-[300px] overflow-y-auto">
                  <SelectItem value="all">All Courses</SelectItem>
                  {courses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Certificate</label>
              <Select value={selectedCertificateFilter} onValueChange={setSelectedCertificateFilter}>
                <SelectTrigger className="w-full rounded-xl border border-gray-300 bg-white">
                  <SelectValue placeholder="Select certificate type" />
                </SelectTrigger>
                <SelectContent className="bg-white border border-gray-300 rounded-xl shadow-lg z-[1000]">
                  <SelectItem value="all">All Courses</SelectItem>
                  <SelectItem value="certificate">Certificate Courses</SelectItem>
                  <SelectItem value="non-certificate">Non-Certificate Courses</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Table */}
          <div className="space-y-4">
            {filtered.length === 0 ? (
              <div className="text-center py-8">
                <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No enrollment data found.</p>
              </div>
            ) : (
              filtered.map((p) => (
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
                          <span>
                            {p.completedItems}/{p.totalItems} items completed
                          </span>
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
                        <Badge className={getProgressColor(p.progress)}>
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

                        {p.progress === 100 && p.hasCertificate && !p.certificateIssued && (
                          <Button size="sm" className="bg-purple-600 hover:bg-purple-700" onClick={() => issueCertificate(p)}>
                            <Gift className="w-4 h-4 mr-1" />
                            Issue Certificate
                          </Button>
                        )}

                        {p.certificateIssued && (
                          <Badge className="bg-purple-100 text-purple-800">
                            <Award className="w-3 h-3 mr-1" />
                            Certificate Issued
                          </Badge>
                        )}

                        {p.progress === 100 && !p.hasCertificate && (
                          <Badge className="bg-green-100 text-green-800">🎉 Course Completed!</Badge>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <CertificateUploadDialog
        isOpen={uploadDialogOpen}
        onClose={() => {
          setUploadDialogOpen(false);
          setSelectedUserProgress(null);
        }}
        onUpload={handleCertificateUpload}
        userName={selectedUserProgress?.userName || ''}
        courseName={selectedUserProgress?.courseName || ''}
      />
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

export default CompletionTracker;
