import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import Navbar from '@/components/Navbar';

const QuizResults = () => {
  const { courseId, assignmentId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();

  const [score, setScore] = useState(0);
  const [passingScore, setPassingScore] = useState(70);
  const [attemptCount, setAttemptCount] = useState(0);
  const [maxAttempts, setMaxAttempts] = useState(3);
  const [quizTitle, setQuizTitle] = useState('');
  const [passed, setPassed] = useState(false);

  useEffect(() => {
    const loadResults = async () => {
      if (!user?.id || !assignmentId || !courseId) return;

      try {
        const { supabase } = await import('@/integrations/supabase/client');
        
        // Fetch submission data
        const { data: submission, error: submissionError } = await supabase
          .from('submissions')
          .select('*')
          .eq('user_id', user.id)
          .eq('assignment_id', assignmentId)
          .eq('course_id', courseId)
          .eq('type', 'quiz')
          .order('submitted_at', { ascending: false })
          .limit(1)
          .single();

        if (submissionError) {
          console.error('Error loading submission:', submissionError);
          return;
        }

        // Fetch quiz data separately
        const { data: quiz, error: quizError } = await supabase
          .from('quizzes')
          .select('title, passing_score')
          .eq('id', assignmentId)
          .single();

        if (quizError) {
          console.error('Error loading quiz:', quizError);
        }

        if (submission) {
          const submissionData = (submission.submission_data as any) || {};
          const quizPassingScore = quiz?.passing_score || 70;
          
          setScore(submission.score || 0);
          setAttemptCount(submissionData.attemptCount || 1);
          setMaxAttempts(submissionData.maxAttempts || 3);
          setPassed((submission.score || 0) >= quizPassingScore);
          setPassingScore(quizPassingScore);
          setQuizTitle(quiz?.title || 'Quiz');
        }
      } catch (error) {
        console.error('Error loading results:', error);
      }
    };

    loadResults();
  }, [assignmentId, courseId, user?.id]);

  const handleReattempt = () => {
    navigate(`/course/${courseId}/assignment/${assignmentId}`);
  };

  const canReattempt = !passed && attemptCount < maxAttempts;

  return (
    <div className="min-h-screen bg-background">
      <Navbar onOpenAuth={() => {}} />
      <div className="container mx-auto px-4 py-8 max-w-3xl">
        <Button 
          variant="outline" 
          onClick={() => navigate(`/course/${courseId}/learn`)}
          className="mb-6"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Course
        </Button>

        <Card className="shadow-lg">
          <CardHeader className="text-center border-b">
            <div className="flex justify-center mb-4">
              {passed ? (
                <div className="rounded-full bg-green-100 p-4">
                  <CheckCircle className="w-16 h-16 text-green-600" />
                </div>
              ) : (
                <div className="rounded-full bg-red-100 p-4">
                  <XCircle className="w-16 h-16 text-red-600" />
                </div>
              )}
            </div>
            <CardTitle className="text-3xl font-bold">
              {passed ? 'Quiz Passed!' : 'Quiz Failed'}
            </CardTitle>
          </CardHeader>

          <CardContent className="pt-6 space-y-6">
            <div className="text-center">
              <h2 className="text-xl font-semibold mb-2">{quizTitle}</h2>
              <div className="flex justify-center items-baseline gap-2 mb-4">
                <span className="text-6xl font-bold text-primary">{score}%</span>
                <span className="text-muted-foreground">/ {passingScore}%</span>
              </div>
              <Badge variant={passed ? "default" : "destructive"} className="text-sm px-4 py-1">
                {passed ? 'PASSED' : 'FAILED'}
              </Badge>
            </div>

            <div className="bg-muted/50 rounded-lg p-4 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Attempt:</span>
                <span className="text-sm">{attemptCount} / {maxAttempts}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Passing Score:</span>
                <span className="text-sm">{passingScore}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Your Score:</span>
                <span className="text-sm font-bold">{score}%</span>
              </div>
            </div>

            {passed ? (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <p className="text-green-800 text-center">
                  Congratulations! Your submission is pending admin approval to unlock the next module.
                </p>
              </div>
            ) : (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-red-800 text-center">
                  You need {passingScore}% to pass. 
                  {canReattempt 
                    ? ` You have ${maxAttempts - attemptCount} attempt(s) remaining.`
                    : ' You have used all attempts.'}
                </p>
              </div>
            )}

            <div className="flex flex-col gap-3 pt-4">
              {canReattempt && (
                <Button 
                  onClick={handleReattempt}
                  className="w-full"
                  size="lg"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Reattempt Quiz
                </Button>
              )}
              
              <Button 
                variant="outline"
                onClick={() => navigate(`/course/${courseId}/learn`)}
                className="w-full"
              >
                Return to Course
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default QuizResults;
