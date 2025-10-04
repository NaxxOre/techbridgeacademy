
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { CheckCircle, Clock, XCircle, Eye, MessageSquare, BookOpen, Users, Download } from 'lucide-react';
import { useCourseContext } from '@/contexts/CourseContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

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
  content: string;
  submittedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  feedback?: string;
  score?: number;
  answers?: any[];
  fileUrl?: string;
  fileName?: string;
  // Attempt request metadata (optional)
  requestType?: string; // e.g., 'additional_attempt'
  currentAttempts?: number;
  requestDate?: string;
}

const SubmissionManager = () => {
  const { courses, unlockNextModule } = useCourseContext();
  const { getEnrollmentRequests } = useAuth();
  const { toast } = useToast();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [feedback, setFeedback] = useState('');
  const [score, setScore] = useState<number>(0);

  useEffect(() => {
    loadSubmissions();
  }, []);

  const loadSubmissions = async () => {
    try {
      const { data, error } = await supabase
        .from('submissions')
        .select(`
          *,
          users!inner(name, email)
        `)
        .order('submitted_at', { ascending: false });

      if (error) {
        console.error('Error loading submissions:', error);
        toast({
          title: 'Error',
          description: 'Failed to load submissions.',
          variant: 'destructive',
        });
        return;
      }

      // Transform data to match the Submission interface
      const transformedSubmissions = data.map((sub: any) => {
        const submissionData = sub.submission_data || {};
        return {
          id: sub.id,
          userId: sub.user_id,
          userName: sub.users?.name || 'Unknown User',
          userEmail: sub.users?.email || 'unknown@email.com',
          courseId: sub.course_id,
          courseName: 'Course', // We'll need to join courses table for this
          assignmentId: sub.assignment_id,
          assignmentTitle: 'Assignment', // We'll need to join assignments table for this
          type: sub.type,
          content: submissionData.text || '',
          submittedAt: sub.submitted_at,
          status: sub.status,
          feedback: sub.feedback,
          score: sub.score,
          answers: submissionData.answers,
          fileUrl: submissionData.file_url,
          fileName: submissionData.file_name,
          // Attempt request fields
          requestType: submissionData.request_type,
          currentAttempts: submissionData.currentAttempts,
          requestDate: submissionData.requestDate,
        } as Submission;
      });

      setSubmissions(transformedSubmissions);
    } catch (error) {
      console.error('Unexpected error:', error);
    }
  };

  const updateSubmissionStatus = async (submissionId: string, status: 'approved' | 'rejected', feedback?: string, score?: number) => {
    try {
      const target = submissions.find(sub => sub.id === submissionId);

      // Build update payload; include score only for real quiz reviews
      const updatePayload: any = {
        status,
        feedback,
        ...(target?.type === 'quiz' && typeof score === 'number' ? { score } : {}),
        reviewed_at: new Date().toISOString(),
      };

      // If approving an additional attempt request, grant +1 maxAttempts in submission_data
      if (status === 'approved' && target?.requestType === 'additional_attempt') {
        const newMax = (target.currentAttempts || 0) + 1;
        updatePayload.submission_data = {
          request_type: 'additional_attempt',
          currentAttempts: target.currentAttempts,
          requestDate: target.requestDate,
          maxAttempts: newMax,
        };
      }

      const { error } = await supabase
        .from('submissions')
        .update(updatePayload)
        .eq('id', submissionId);

      if (error) {
        console.error('Error updating submission:', error);
        toast({
          title: 'Error',
          description: 'Failed to update submission status.',
          variant: 'destructive',
        });
        return;
      }

      // If approved and NOT an attempt request, unlock next module
      if (status === 'approved' && target?.requestType !== 'additional_attempt') {
        const submission = submissions.find(sub => sub.id === submissionId);
        if (submission) {
          // Find the current module that contains this assignment/quiz
          const course = courses.find(c => c.id === submission.courseId);
          if (course) {
            const currentModule = course.modules?.find(module => 
              module.assignments?.some(assignment => assignment.id === submission.assignmentId) ||
              module.quizzes?.some(quiz => quiz.id === submission.assignmentId)
            );
            
            if (currentModule) {
              console.log('🎯 Unlocking next module after approving submission for:', {
                courseId: submission.courseId,
                currentModuleId: currentModule.id,
                userId: submission.userId,
                assignmentId: submission.assignmentId,
                moduleAssignments: currentModule.assignments?.map(a => a.id),
                moduleQuizzes: currentModule.quizzes?.map(q => q.id)
              });
              
              // Call unlock with a small delay to ensure database is updated
              setTimeout(() => {
                unlockNextModule(submission.courseId, currentModule.id, submission.userId);
              }, 500);
            } else {
              console.error('❌ Could not find module containing assignment/quiz:', submission.assignmentId);
            }
          } else {
            console.error('❌ Could not find course:', submission.courseId);
          }
        } else {
          console.error('❌ Could not find submission:', submissionId);
        }
      }
      
      toast({
        title: status === 'approved' ? 'Submission Approved' : 'Submission Rejected',
        description: `The submission has been ${status}.`,
      });
      
      // Reload submissions
      await loadSubmissions();
      
      setSelectedSubmission(null);
      setFeedback('');
      setScore(0);
    } catch (error) {
      console.error('Unexpected error:', error);
      toast({
        title: 'Error',
        description: 'An unexpected error occurred.',
        variant: 'destructive',
      });
    }
  };

  const downloadFile = async (fileUrl: string, fileName: string) => {
    try {
      const response = await fetch(fileUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Error downloading file:', error);
      toast({
        title: 'Download Error',
        description: 'Failed to download file.',
        variant: 'destructive',
      });
    }
  };

  const filteredSubmissions = selectedCourse === 'all' 
    ? submissions 
    : submissions.filter(sub => sub.courseId === selectedCourse);

  const pendingSubmissions = filteredSubmissions.filter(sub => sub.status === 'pending');
  const reviewedSubmissions = filteredSubmissions.filter(sub => sub.status !== 'pending');

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved': return 'bg-green-100 text-green-800';
      case 'rejected': return 'bg-red-100 text-red-800';
      default: return 'bg-yellow-100 text-yellow-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved': return <CheckCircle className="w-4 h-4" />;
      case 'rejected': return <XCircle className="w-4 h-4" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">Submission Management</CardTitle>
          <CardDescription>Review and manage student submissions</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <Card className="border border-gray-200 rounded-xl">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Submissions</p>
                    <p className="text-2xl font-bold text-gray-900">{filteredSubmissions.length}</p>
                  </div>
                  <BookOpen className="w-8 h-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-gray-200 rounded-xl">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Pending Review</p>
                    <p className="text-2xl font-bold text-gray-900">{pendingSubmissions.length}</p>
                  </div>
                  <Clock className="w-8 h-8 text-yellow-600" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-gray-200 rounded-xl">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Reviewed</p>
                    <p className="text-2xl font-bold text-gray-900">{reviewedSubmissions.length}</p>
                  </div>
                  <CheckCircle className="w-8 h-8 text-green-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Course Filter */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Course</label>
            <Select value={selectedCourse} onValueChange={setSelectedCourse}>
              <SelectTrigger className="w-full max-w-md rounded-xl border border-gray-300 bg-white">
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

          {/* Submissions List */}
          <div className="space-y-4">
            {filteredSubmissions.length === 0 ? (
              <div className="text-center py-8">
                <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No submissions found.</p>
              </div>
            ) : (
              filteredSubmissions.map((submission) => (
                <Card key={submission.id} className="border border-gray-200 rounded-xl">
                  <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between space-y-3 md:space-y-0">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <div>
                            <h4 className="font-semibold text-gray-900">{submission.userName}</h4>
                            <p className="text-sm text-gray-600">{submission.userEmail}</p>
                          </div>
                        </div>
                        
                        <div className="mb-2">
                          <p className="text-sm font-medium text-gray-700">{submission.courseName}</p>
                          <p className="text-sm text-gray-600">{submission.assignmentTitle}</p>
                          <p className="text-xs text-gray-500 mt-1">
                            Submitted: {new Date(submission.submittedAt).toLocaleDateString()}
                          </p>
                        </div>
                        
                        <div className="flex items-center space-x-2">
                          <Badge className={`text-xs rounded-lg ${getStatusColor(submission.status)}`}>
                            {getStatusIcon(submission.status)}
                            <span className="ml-1">{submission.status}</span>
                          </Badge>
                          <Badge className="bg-blue-100 text-blue-800 text-xs rounded-lg">
                            {submission.type}
                          </Badge>
                          {submission.score !== undefined && (
                            <Badge className="bg-purple-100 text-purple-800 text-xs rounded-lg">
                              Score: {submission.score}%
                            </Badge>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex space-x-2">
                        {submission.fileUrl && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => downloadFile(submission.fileUrl!, submission.fileName || 'assignment.zip')}
                            className="rounded-xl"
                          >
                            <Download className="w-4 h-4 mr-1" />
                            Download
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedSubmission(submission)}
                          className="rounded-xl"
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          Review
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Review Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle>
                {selectedSubmission.requestType === 'additional_attempt' 
                  ? 'Additional Attempt Request' 
                  : 'Review Submission'}
              </CardTitle>
              <CardDescription>
                {selectedSubmission.requestType === 'additional_attempt'
                  ? `Request for additional quiz attempts`
                  : `${selectedSubmission.type === 'quiz' ? 'Quiz' : 'Assignment'}: ${selectedSubmission.assignmentTitle}`}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-semibold mb-2">Student Information</h4>
                <p><strong>Name:</strong> {selectedSubmission.userName}</p>
                <p><strong>Email:</strong> {selectedSubmission.userEmail}</p>
                <p><strong>Course:</strong> {selectedSubmission.courseName}</p>
                <p><strong>Submitted:</strong> {new Date(selectedSubmission.submittedAt).toLocaleString()}</p>
              </div>

              {selectedSubmission.requestType === 'additional_attempt' ? (
                <div>
                  <h4 className="font-semibold mb-2">Request Details</h4>
                  <div className="p-3 bg-yellow-50 rounded-lg space-y-2">
                    <p className="font-medium text-yellow-900">Student is requesting additional quiz attempts</p>
                    <p className="text-sm text-yellow-800">Current Attempts: {selectedSubmission.currentAttempts || 0}</p>
                    <p className="text-sm text-yellow-800">Assignment: {selectedSubmission.assignmentTitle}</p>
                    <p className="text-sm text-yellow-700 mt-2">
                      Approving this request will grant the student one additional attempt.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <h4 className="font-semibold mb-2">Submission Content</h4>
                    {selectedSubmission.type === 'quiz' && selectedSubmission.answers ? (
                      <div className="space-y-2">
                        <div className="p-3 bg-gray-50 rounded-lg">
                          <p className="font-medium">Quiz Score: {selectedSubmission.score}%</p>
                          <p className="text-sm text-gray-600 mt-2">
                            Answers: {typeof selectedSubmission.answers === 'object' ? 
                              Object.keys(selectedSubmission.answers).length : 0} questions answered
                          </p>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="p-3 bg-gray-50 rounded-lg mb-3">
                          <p className="whitespace-pre-wrap">{selectedSubmission.content || 'No text submission'}</p>
                        </div>
                        {selectedSubmission.fileUrl && (
                          <div className="p-3 bg-blue-50 rounded-lg flex items-center justify-between">
                            <div>
                              <p className="font-medium text-blue-900">Attached File</p>
                              <p className="text-sm text-blue-700">{selectedSubmission.fileName}</p>
                            </div>
                            <Button
                              size="sm"
                              onClick={() => downloadFile(selectedSubmission.fileUrl!, selectedSubmission.fileName || 'assignment.zip')}
                              className="rounded-xl"
                            >
                              <Download className="w-4 h-4 mr-1" />
                              Download
                            </Button>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {selectedSubmission.type === 'quiz' && selectedSubmission.requestType !== 'additional_attempt' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Score (%)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={score}
                        onChange={(e) => setScore(Number(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Feedback (Optional)
                    </label>
                    <Textarea
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder="Provide feedback to the student..."
                      className="rounded-xl"
                      rows={4}
                    />
                  </div>
                </>
              )}

              <div className="flex justify-end space-x-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedSubmission(null);
                    setFeedback('');
                    setScore(0);
                  }}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => updateSubmissionStatus(selectedSubmission.id, 'rejected', feedback)}
                  className="rounded-xl"
                >
                  <XCircle className="w-4 h-4 mr-1" />
                  {selectedSubmission.requestType === 'additional_attempt' ? 'Deny Request' : 'Reject'}
                </Button>
                <Button
                  onClick={() => updateSubmissionStatus(
                    selectedSubmission.id, 
                    'approved', 
                    feedback,
                    selectedSubmission.type === 'quiz' && selectedSubmission.requestType !== 'additional_attempt' ? score : undefined
                  )}
                  className="bg-green-600 hover:bg-green-700 rounded-xl"
                >
                  <CheckCircle className="w-4 h-4 mr-1" />
                  {selectedSubmission.requestType === 'additional_attempt' ? 'Grant Attempt' : 'Approve'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default SubmissionManager;
