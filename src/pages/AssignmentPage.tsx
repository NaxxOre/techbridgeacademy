import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { ArrowLeft, Upload, CheckCircle, AlertTriangle, Clock, FileText, HelpCircle, MessageSquare } from 'lucide-react';
import { useCourseContext } from '@/contexts/CourseContext';
import { useAuth } from '@/contexts/AuthContext';
import Navbar from '@/components/Navbar';

const AssignmentPage = () => {
  const { courseId, assignmentId } = useParams();
  const { getCourse } = useCourseContext();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const [submissionText, setSubmissionText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<{[key: string]: number}>({});
  const [submissionStatus, setSubmissionStatus] = useState<string | null>(null);
  const [attemptCount, setAttemptCount] = useState(0);
  const [maxAttempts, setMaxAttempts] = useState(2);
  const [canAttempt, setCanAttempt] = useState(true);
  const [adminFeedback, setAdminFeedback] = useState<string>('');

  const course = getCourse(courseId || '');
  let assignment = null;
  let quiz = null;
  let isQuiz = false;
  let currentModuleId = null; // Track which module this assignment/quiz belongs to

  // Find the assignment or quiz in the course modules
  if (course) {
    for (const module of course.modules) {
      // Check assignments first
      const foundAssignment = module.assignments.find(a => a.id === assignmentId);
      if (foundAssignment) {
        assignment = foundAssignment;
        currentModuleId = module.id; // Store the module ID
        break;
      }
      
      // Check quizzes
      const foundQuiz = module.quizzes?.find(q => q.id === assignmentId);
      if (foundQuiz) {
        quiz = foundQuiz;
        isQuiz = true;
        currentModuleId = module.id; // Store the module ID
        break;
      }
    }
  }

  // Load existing submission status from Supabase
  useEffect(() => {
    const loadSubmission = async () => {
      if (!user?.id || !assignmentId || !courseId) return;

      try {
        const { supabase } = await import('@/integrations/supabase/client');
        
        const { data, error } = await supabase
          .from('submissions')
          .select('*')
          .eq('user_id', user.id)
          .eq('assignment_id', assignmentId)
          .eq('course_id', courseId)
          .eq('type', isQuiz ? 'quiz' : 'assignment')
          .order('submitted_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error) {
          console.error('Error loading submission:', error);
          return;
        }

        if (data) {
          const submissionData = (data.submission_data as any) || {};
          
          setSubmissionStatus(data.status);
          setAdminFeedback(data.feedback || '');
          
          if (isQuiz) {
            const attemptCount = submissionData.attemptCount || 0;
            const maxAttempts = submissionData.maxAttempts || 2;
            setAttemptCount(attemptCount);
            setMaxAttempts(maxAttempts);
            
            const canReattempt = data.status === 'pending' || (attemptCount < maxAttempts);
            setCanAttempt(canReattempt);
            
            if (submissionData.answers) {
              setQuizAnswers(submissionData.answers);
            }
          } else {
            setSubmissionText(submissionData.text || '');
          }
          
          console.log('Loaded submission from Supabase:', data);
        }
      } catch (error) {
        console.error('Unexpected error loading submission:', error);
      }
    };

    loadSubmission();
  }, [assignmentId, courseId, user?.id, isQuiz]);

  if (!course || (!assignment && !quiz)) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar onOpenAuth={() => {}} />
        <div className="container mx-auto px-4 py-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-4">{isQuiz ? 'Quiz' : 'Assignment'} Not Found</h1>
            <p className="text-gray-600">The {isQuiz ? 'quiz' : 'assignment'} you're looking for doesn't exist.</p>
            <Button 
              onClick={() => navigate(`/course/${courseId}/learn`)}
              className="mt-4"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Course
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Check if it's a ZIP file for assignments
      if (!isQuiz && !file.name.toLowerCase().endsWith('.zip')) {
        toast({
          title: "File Type Error",
          description: "Only ZIP files are allowed for assignment submissions.",
          variant: "destructive"
        });
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleQuizAnswerChange = (questionId: string, answerIndex: number) => {
    setQuizAnswers(prev => ({
      ...prev,
      [questionId]: answerIndex
    }));
  };

  const calculateQuizScore = () => {
    if (!quiz) return 0;
    
    let correctAnswers = 0;
    quiz.questions.forEach(question => {
      if (quizAnswers[question.id] === question.correctAnswer) {
        correctAnswers++;
      }
    });
    
    return Math.round((correctAnswers / quiz.questions.length) * 100);
  };

  const requestAdditionalAttempt = async () => {
    if (!user || !quiz) return;

    try {
      const { supabase } = await import('@/integrations/supabase/client');
      
      // Create a special submission type for attempt requests
      const { error } = await supabase
        .from('submissions')
        .insert({
          user_id: user.id,
          course_id: courseId,
          assignment_id: assignmentId,
          type: 'attempt-request',
          submission_data: {
            currentAttempts: attemptCount,
            requestDate: new Date().toISOString()
          },
          status: 'pending'
        });

      if (error) {
        console.error('Error submitting attempt request:', error);
        toast({
          title: "Error",
          description: "Failed to submit request. Please try again.",
          variant: "destructive"
        });
        return;
      }

      toast({
        title: "Request Submitted",
        description: "Your request for additional quiz attempts has been sent to the admin for approval."
      });
    } catch (error) {
      console.error('Error:', error);
    }
  };

  // Helper function to convert file to base64 for storage
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64 = reader.result as string;
        resolve(base64.split(',')[1]); // Remove data:type;base64, prefix
      };
      reader.onerror = error => reject(error);
    });
  };

  const handleSubmit = async () => {
    if (!user) {
      toast({
        title: "Error",
        description: "You must be logged in to submit."
      });
      return;
    }

    if (isQuiz) {
      // Check if can attempt
      if (!canAttempt) {
        toast({
          title: "Attempts Exhausted",
          description: "You have used all available attempts. Please request additional attempts from admin."
        });
        return;
      }

      // Validate quiz answers
      if (!quiz || Object.keys(quizAnswers).length !== quiz.questions.length) {
        toast({
          title: "Error",
          description: "Please answer all questions before submitting."
        });
        return;
      }

      const score = calculateQuizScore();
      const passed = score >= quiz.passingScore;
      const newAttemptCount = attemptCount + 1;

      // Check if this is the last allowed attempt
      const attemptsRemaining = maxAttempts - newAttemptCount;

      const quizSubmission = {
        id: `quiz-${Date.now()}`,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        courseId: courseId,
        courseName: course.title,
        assignmentId: assignmentId,
        assignmentTitle: quiz.title,
        moduleId: currentModuleId,
        type: 'quiz',
        answers: quizAnswers,
        score: score,
        passed: passed,
        attemptCount: newAttemptCount,
        maxAttempts: maxAttempts,
        submissionDate: new Date().toISOString(),
        status: passed ? 'pending' : (newAttemptCount >= maxAttempts ? 'failed' : 'failed')
      };

      // Save to Supabase
      try {
        const { supabase } = await import('@/integrations/supabase/client');
        
        const { error } = await supabase
          .from('submissions')
          .insert({
            user_id: user.id,
            course_id: courseId,
            assignment_id: assignmentId,
            type: 'quiz',
            submission_data: {
              answers: quizAnswers,
              attemptCount: newAttemptCount,
              maxAttempts: maxAttempts
            },
            score: score,
            status: quizSubmission.status
          });

        if (error) {
          console.error('Error saving quiz submission:', error);
          toast({
            title: "Submission Error",
            description: "Failed to save your quiz submission. Please try again.",
            variant: "destructive"
          });
          return;
        }

        setSubmissionStatus(quizSubmission.status);
        setAttemptCount(newAttemptCount);

        // Update canAttempt status
        if (newAttemptCount >= maxAttempts && !passed) {
          setCanAttempt(false);
        }

        if (passed) {
          toast({
            title: "Quiz Passed!",
            description: `Congratulations! You scored ${score}%. Your submission is now pending admin approval to unlock the next module.`
          });
        } else {
          if (attemptsRemaining > 0) {
            toast({
              title: "Quiz Failed",
              description: `You scored ${score}%. You need ${quiz.passingScore}% to pass. You have ${attemptsRemaining} attempt(s) remaining.`
            });
          } else {
            toast({
              title: "Quiz Failed - Attempts Exhausted",
              description: `You scored ${score}%. You have used all ${maxAttempts} attempts. You can request additional attempts from admin.`
            });
          }
        }
      } catch (error) {
        console.error('Error submitting quiz:', error);
        toast({
          title: "Submission Error",
          description: "An unexpected error occurred. Please try again.",
          variant: "destructive"
        });
      }

    } else {
      // Handle assignment submission
      if (!submissionText.trim() && !selectedFile) {
        toast({
          title: "Error",
          description: "Please provide your submission text or upload a ZIP file."
        });
        return;
      }

      try {
        const { supabase } = await import('@/integrations/supabase/client');
        
        let fileUrl = null;
        let fileName = null;

        // Upload file to Supabase Storage if present
        if (selectedFile) {
          const fileExt = selectedFile.name.split('.').pop();
          const filePath = `${user.id}/${assignmentId}-${Date.now()}.${fileExt}`;
          
          const { error: uploadError } = await supabase.storage
            .from('submissions')
            .upload(filePath, selectedFile);

          if (uploadError) {
            console.error('Error uploading file:', uploadError);
            toast({
              title: "Upload Error",
              description: "Failed to upload file. Please try again.",
              variant: "destructive"
            });
            return;
          }

          const { data: { publicUrl } } = supabase.storage
            .from('submissions')
            .getPublicUrl(filePath);

          fileUrl = publicUrl;
          fileName = selectedFile.name;
        }

        const { error } = await supabase
          .from('submissions')
          .insert({
            user_id: user.id,
            course_id: courseId,
            assignment_id: assignmentId,
            type: 'assignment',
            submission_data: {
              text: submissionText,
              file_url: fileUrl,
              file_name: fileName
            },
            status: 'pending'
          });

        if (error) {
          console.error('Error saving assignment submission:', error);
          toast({
            title: "Submission Error",
            description: "Failed to save your assignment. Please try again.",
            variant: "destructive"
          });
          return;
        }

        setSubmissionStatus('pending');

        toast({
          title: "Assignment submitted!",
          description: selectedFile ? 
            `Your assignment with ZIP file "${selectedFile.name}" has been submitted for review.` :
            "Your assignment has been submitted for review."
        });
      } catch (error) {
        console.error('Error processing file:', error);
        toast({
          title: "Submission Error",
          description: "There was an error processing your file. Please try again.",
          variant: "destructive"
        });
      }
    }
  };

  const handleReattempt = async () => {
    if (isQuiz && attemptCount >= maxAttempts) {
      // Check if admin has granted additional attempts in Supabase
      try {
        const { supabase } = await import('@/integrations/supabase/client');
        
        const { data, error } = await supabase
          .from('submissions')
          .select('submission_data')
          .eq('user_id', user?.id)
          .eq('assignment_id', assignmentId)
          .eq('course_id', courseId)
          .eq('type', 'quiz')
          .order('submitted_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!error && data) {
          const submissionData = (data.submission_data as any) || {};
          const updatedMaxAttempts = submissionData.maxAttempts || maxAttempts;
          
          if (updatedMaxAttempts > attemptCount) {
            setMaxAttempts(updatedMaxAttempts);
            setCanAttempt(true);
          } else {
            toast({
              title: "Attempts Exhausted",
              description: "You have used all available attempts. Please request additional attempts from admin."
            });
            return;
          }
        }
      } catch (error) {
        console.error('Error checking attempts:', error);
      }
    }

    setQuizAnswers({});
    setSubmissionStatus(null);
    setCanAttempt(true);
    toast({
      title: "Quiz Reset",
      description: "You can now reattempt the quiz. Good luck!"
    });
  };

  const currentItem = isQuiz ? quiz : assignment;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar onOpenAuth={() => {}} />
      <div className="container mx-auto px-4 py-6 max-w-4xl">
        <div className="mb-6">
          <Button 
            variant="outline" 
            onClick={() => navigate(`/course/${courseId}/learn`)}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Course
          </Button>
          
          <div className="flex items-center gap-2 mb-2">
            {isQuiz ? (
              <HelpCircle className="w-6 h-6 text-orange-600" />
            ) : (
              <FileText className="w-6 h-6 text-purple-600" />
            )}
            <h1 className="text-3xl font-bold text-gray-900">{currentItem.title}</h1>
          </div>
          
          <p className="text-gray-600 mb-4">{currentItem.description}</p>
          
          {submissionStatus && (
            <div className="mb-4 space-y-2">
              <Badge className={`${
                submissionStatus === 'approved' 
                  ? 'bg-green-100 text-green-800'
                  : submissionStatus === 'failed'
                  ? 'bg-red-100 text-red-800' 
                  : submissionStatus === 'rejected'
                  ? 'bg-red-100 text-red-800'
                  : submissionStatus === 'pending'
                  ? 'bg-blue-100 text-blue-800'
                  : 'bg-yellow-100 text-yellow-800'
              }`}>
                {submissionStatus === 'approved' && <CheckCircle className="w-4 h-4 mr-1" />}
                {(submissionStatus === 'failed' || submissionStatus === 'rejected') && <AlertTriangle className="w-4 h-4 mr-1" />}
                {submissionStatus === 'pending' && <Clock className="w-4 h-4 mr-1" />}
                Status: {submissionStatus}
              </Badge>

              {/* Admin Feedback Display */}
              {adminFeedback && (
                <Card className="border-l-4 border-l-blue-500 bg-blue-50">
                  <CardContent className="pt-4">
                    <div className="flex items-start space-x-2">
                      <MessageSquare className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <h4 className="font-medium text-blue-900 mb-1">Admin Feedback</h4>
                        <p className="text-blue-800 text-sm whitespace-pre-wrap">{adminFeedback}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
              
              {isQuiz && attemptCount > 0 && (
                <div className="text-sm text-gray-600">
                  Attempt: {attemptCount}/{maxAttempts} 
                  {attemptCount >= maxAttempts && submissionStatus === 'failed' && ' (Request additional attempts if needed)'}
                </div>
              )}
              
              {isQuiz && (submissionStatus === 'failed' || submissionStatus === 'pending') && canAttempt && (
                <Button
                  onClick={handleReattempt}
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
                >
                  Reattempt Quiz
                </Button>
              )}
              
              {isQuiz && !canAttempt && attemptCount >= maxAttempts && (
                <div className="space-y-2">
                  <p className="text-sm text-orange-600">
                    You have exhausted all attempts ({attemptCount}/{maxAttempts}). Request additional attempts from admin.
                  </p>
                  <Button
                    onClick={requestAdditionalAttempt}
                    variant="outline"
                    className="border-orange-200 text-orange-700 hover:bg-orange-50 rounded-lg"
                  >
                    Request Additional Attempts
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Only show submission form if not approved */}
        {submissionStatus !== 'approved' ? (
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle className="text-xl">
                {isQuiz ? 'Quiz Questions' : 'Assignment Submission'}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {isQuiz ? (
                <>
                  {quiz?.questions.map((question, index) => (
                    <div key={question.id} className="space-y-3 pb-4 border-b last:border-b-0">
                      <h3 className="font-medium text-gray-900">
                        {index + 1}. {question.question}
                      </h3>
                      <RadioGroup 
                        value={quizAnswers[question.id]?.toString()}
                        onValueChange={(value) => handleQuizAnswerChange(question.id, parseInt(value))}
                      >
                        {question.options.map((option, optionIndex) => (
                          <div key={optionIndex} className="flex items-center space-x-2">
                            <RadioGroupItem 
                              value={optionIndex.toString()} 
                              id={`${question.id}-${optionIndex}`}
                            />
                            <Label 
                              htmlFor={`${question.id}-${optionIndex}`}
                              className="cursor-pointer"
                            >
                              {option}
                            </Label>
                          </div>
                        ))}
                      </RadioGroup>
                    </div>
                  ))}
                  <Button 
                    onClick={handleSubmit}
                    className="w-full bg-orange-600 hover:bg-orange-700 text-white rounded-lg"
                    disabled={!canAttempt}
                  >
                    Submit Quiz
                  </Button>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">
                      {assignment?.uploadField || 'Assignment Response'}
                    </label>
                    <Textarea
                      value={submissionText}
                      onChange={(e) => setSubmissionText(e.target.value)}
                      placeholder="Enter your assignment response here..."
                      rows={8}
                      className="w-full border-gray-300 rounded-lg"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">
                      Upload ZIP File (Required for file submissions)
                    </label>
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition-colors">
                      <input
                        type="file"
                        accept=".zip"
                        onChange={handleFileChange}
                        className="hidden"
                        id="file-upload"
                      />
                      <label htmlFor="file-upload" className="cursor-pointer">
                        <Upload className="w-12 h-12 mx-auto text-gray-400 mb-2" />
                        <p className="text-gray-600">Click to upload a ZIP file</p>
                        <p className="text-sm text-gray-500 mt-1">Only ZIP files are accepted</p>
                        {selectedFile && (
                          <p className="text-sm text-blue-600 mt-2">
                            Selected: {selectedFile.name}
                          </p>
                        )}
                      </label>
                    </div>
                  </div>

                  <Button 
                    onClick={handleSubmit}
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white rounded-lg"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    Submit Assignment
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card className="border-0 shadow-lg bg-green-50">
            <CardContent className="py-12 text-center">
              <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-green-900 mb-2">
                {isQuiz ? 'Quiz Completed!' : 'Assignment Approved!'}
              </h3>
              <p className="text-green-700 mb-6">
                Congratulations! Your {isQuiz ? 'quiz' : 'assignment'} has been approved by the instructor.
              </p>
              <Button
                onClick={() => navigate(`/course/${courseId}/learn`)}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Course
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default AssignmentPage;
