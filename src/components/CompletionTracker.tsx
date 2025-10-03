
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trophy, Users, BookOpen, CheckCircle, Clock, Award, Gift, Filter } from 'lucide-react';
import { useCourseContext } from '@/contexts/CourseContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import CertificateUploadDialog from './CertificateUploadDialog';
import { supabase } from '@/integrations/supabase/client';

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

interface Certificate {
  id: string;
  userId: string;
  courseId: string;
  courseName: string;
  userName: string;
  issueDate: string;
  certificateUrl: string;
  certificateFile?: string;
}

const CompletionTracker = () => {
  const { courses } = useCourseContext();
  const { getEnrollmentRequests } = useAuth();
  const { toast } = useToast();
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [selectedCertificateFilter, setSelectedCertificateFilter] = useState<string>('all');
  const [userProgress, setUserProgress] = useState<UserProgress[]>([]);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedUserProgress, setSelectedUserProgress] = useState<UserProgress | null>(null);

  useEffect(() => {
    calculateUserProgress();
  }, [courses, selectedCourse, selectedCertificateFilter]);

  const calculateUserProgress = async () => {
    const enrollmentRequests = getEnrollmentRequests();
    const certificates = JSON.parse(localStorage.getItem('certificates') || '[]');
    const approvedEnrollments = enrollmentRequests.filter(req => req.status === 'approved');
    
    const progressData: UserProgress[] = [];

    for (const enrollment of approvedEnrollments) {
      const course = courses.find(c => c.id === enrollment.courseId);
      if (!course) continue;

      // Apply course filter
      if (selectedCourse !== 'all' && course.id !== selectedCourse) continue;

      // Apply certificate filter
      if (selectedCertificateFilter === 'certificate' && !course.certificate) continue;
      if (selectedCertificateFilter === 'non-certificate' && course.certificate) continue;

      // Count total assignments and quizzes in the course
      let totalItems = 0;
      course.modules?.forEach(module => {
        totalItems += (module.assignments?.length || 0) + (module.quizzes?.length || 0);
      });

      // Fetch completed submissions from Supabase
      const { data: userSubmissions, error } = await supabase
        .from('submissions')
        .select('*')
        .eq('user_id', enrollment.userId)
        .eq('course_id', enrollment.courseId)
        .eq('status', 'approved');

      if (error) {
        console.error('Error fetching submissions:', error);
        continue;
      }

      const completedItems = userSubmissions?.length || 0;
      const progress = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
      const certificateEligible = progress === 100 && course.certificate;
      
      // Check if certificate is already issued
      const certificateIssued = certificates.some((cert: Certificate) => 
        cert.userId === enrollment.userId && cert.courseId === enrollment.courseId
      );

      progressData.push({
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
        hasCertificate: course.certificate || false
      });
    }

    setUserProgress(progressData);
  };

  const issueCertificate = (userProgress: UserProgress) => {
    setSelectedUserProgress(userProgress);
    setUploadDialogOpen(true);
  };

  const handleCertificateUpload = (file: File) => {
    if (!selectedUserProgress) return;

    const certificates = JSON.parse(localStorage.getItem('certificates') || '[]');
    
    // Create a unique filename and store file info
    const fileExtension = file.name.split('.').pop();
    const fileName = `certificate_${selectedUserProgress.courseName.replace(/\s+/g, '_')}_${selectedUserProgress.userName.replace(/\s+/g, '_')}.${fileExtension}`;
    
    // In a real app, you'd upload to a server. For now, we'll create a data URL
    const reader = new FileReader();
    reader.onload = (e) => {
      const newCertificate = {
        id: `cert_${Date.now()}_${selectedUserProgress.userId}_${selectedUserProgress.courseId}`,
        userId: selectedUserProgress.userId,
        courseId: selectedUserProgress.courseId,
        courseName: selectedUserProgress.courseName,
        userName: selectedUserProgress.userName,
        issueDate: new Date().toISOString(),
        certificateUrl: e.target?.result as string // Store the data URL directly as certificateUrl
      };

      certificates.push(newCertificate);
      
      try {
        localStorage.setItem('certificates', JSON.stringify(certificates));
        
        toast({
          title: "Certificate Issued!",
          description: `Certificate has been issued to ${selectedUserProgress.userName} for completing ${selectedUserProgress.courseName}.`
        });

        // Refresh the progress data
        calculateUserProgress();
        setSelectedUserProgress(null);
      } catch (error) {
        console.error('Error saving certificate:', error);
        toast({
          title: "Storage Error",
          description: "Failed to save certificate. Please try with a smaller file.",
          variant: "destructive"
        });
      }
    };
    
    reader.readAsDataURL(file);
  };

  const filteredProgress = userProgress;

  const stats = {
    totalEnrolled: userProgress.length,
    completedCourses: userProgress.filter(p => p.progress === 100).length,
    certificatesEligible: userProgress.filter(p => p.certificateEligible && !p.certificateIssued).length,
    certificatesIssued: userProgress.filter(p => p.certificateIssued).length,
    averageProgress: userProgress.length > 0 
      ? Math.round(userProgress.reduce((sum, p) => sum + p.progress, 0) / userProgress.length)
      : 0
  };

  const getProgressColor = (progress: number) => {
    if (progress === 100) return 'bg-green-100 text-green-800';
    if (progress >= 75) return 'bg-blue-100 text-blue-800';
    if (progress >= 50) return 'bg-yellow-100 text-yellow-800';
    return 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="space-y-6">
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">Course Completion Tracker</CardTitle>
          <CardDescription>Monitor student progress and issue certificates</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            <Card className="border border-gray-200 rounded-xl">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Enrolled</p>
                    <p className="text-2xl font-bold text-gray-900">{stats.totalEnrolled}</p>
                  </div>
                  <Users className="w-8 h-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-gray-200 rounded-xl">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Completed</p>
                    <p className="text-2xl font-bold text-gray-900">{stats.completedCourses}</p>
                  </div>
                  <CheckCircle className="w-8 h-8 text-green-600" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-gray-200 rounded-xl">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Pending Certificates</p>
                    <p className="text-2xl font-bold text-gray-900">{stats.certificatesEligible}</p>
                  </div>
                  <Award className="w-8 h-8 text-orange-600" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-gray-200 rounded-xl">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Certificates Issued</p>
                    <p className="text-2xl font-bold text-gray-900">{stats.certificatesIssued}</p>
                  </div>
                  <Gift className="w-8 h-8 text-purple-600" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-gray-200 rounded-xl">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Avg Progress</p>
                    <p className="text-2xl font-bold text-gray-900">{stats.averageProgress}%</p>
                  </div>
                  <Trophy className="w-8 h-8 text-yellow-600" />
                </div>
              </CardContent>
            </Card>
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
                  <SelectItem value="all" className="text-gray-900 hover:bg-gray-100 focus:bg-gray-100 cursor-pointer py-2 px-3">
                    All Courses
                  </SelectItem>
                  {courses.map((course) => (
                    <SelectItem 
                      key={course.id} 
                      value={course.id} 
                      className="text-gray-900 hover:bg-gray-100 focus:bg-gray-100 cursor-pointer py-2 px-3"
                    >
                      {course.title}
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
                  <SelectItem value="all" className="text-gray-900 hover:bg-gray-100 focus:bg-gray-100 cursor-pointer py-2 px-3">
                    All Courses
                  </SelectItem>
                  <SelectItem value="certificate" className="text-gray-900 hover:bg-gray-100 focus:bg-gray-100 cursor-pointer py-2 px-3">
                    Certificate Courses
                  </SelectItem>
                  <SelectItem value="non-certificate" className="text-gray-900 hover:bg-gray-100 focus:bg-gray-100 cursor-pointer py-2 px-3">
                    Non-Certificate Courses
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Progress Table */}
          <div className="space-y-4">
            {filteredProgress.length === 0 ? (
              <div className="text-center py-8">
                <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No enrollment data found.</p>
              </div>
            ) : (
              filteredProgress.map((progress, index) => (
                <Card key={index} className="border border-gray-200 rounded-xl">
                  <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between space-y-3 md:space-y-0">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <div>
                            <h4 className="font-semibold text-gray-900">{progress.userName}</h4>
                            <p className="text-sm text-gray-600">{progress.userEmail}</p>
                          </div>
                        </div>
                        
                        <div className="mb-2">
                          <p className="text-sm font-medium text-gray-700 mb-1">{progress.courseName}</p>
                          <div className="flex items-center space-x-2">
                            <Progress value={progress.progress} className="flex-1 h-2" />
                            <span className="text-sm font-medium text-gray-600 min-w-[3rem]">
                              {progress.progress}%
                            </span>
                          </div>
                        </div>
                        
                        <div className="flex items-center space-x-4 text-sm text-gray-600">
                          <span>{progress.completedItems}/{progress.totalItems} items completed</span>
                          <Badge className={progress.hasCertificate ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                            {progress.hasCertificate ? (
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
                        <Badge className={getProgressColor(progress.progress)}>
                          {progress.progress === 100 ? (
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
                        
                        {progress.progress === 100 && progress.hasCertificate && !progress.certificateIssued && (
                          <Button
                            size="sm"
                            onClick={() => issueCertificate(progress)}
                            className="bg-purple-600 hover:bg-purple-700"
                          >
                            <Gift className="w-4 h-4 mr-1" />
                            Issue Certificate
                          </Button>
                        )}
                        
                        {progress.certificateIssued && (
                          <Badge className="bg-purple-100 text-purple-800">
                            <Award className="w-3 h-3 mr-1" />
                            Certificate Issued
                          </Badge>
                        )}

                        {progress.progress === 100 && !progress.hasCertificate && (
                          <Badge className="bg-green-100 text-green-800">
                            🎉 Course Completed!
                          </Badge>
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

      {/* Certificate Upload Dialog */}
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

export default CompletionTracker;
