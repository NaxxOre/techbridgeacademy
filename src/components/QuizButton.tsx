import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { notifyAdminTelegram } from '@/lib/telegramNotifications';

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
}

interface Quiz {
  id: string;
  title: string;
  description: string;
  questions: QuizQuestion[];
  passingScore: number;
  isLocked?: boolean;
}

interface QuizButtonProps {
  quiz: Quiz;
  courseId: string;
  courseName: string;
  moduleId: string;
}

const BASE_MAX = 2; // ← your rule (2 attempts total unless admin grants extras)

const QuizButton: React.FC<QuizButtonProps> = ({ quiz, courseId, courseName, moduleId }) => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showResults, setShowResults] = useState(false);
  const [attemptUsed, setAttemptUsed] = useState(0);
  const [attemptGranted, setAttemptGranted] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [busy, setBusy] = useState(false);

  const effectiveMax = useMemo(() => BASE_MAX + attemptGranted, [attemptGranted]);
  const canAttempt = !isCompleted && attemptUsed < effectiveMax;

  const calculateScore = () => {
    const correct = quiz.questions.reduce((acc, q) => acc + (answers[q.id] === q.correctAnswer ? 1 : 0), 0);
    return (correct / quiz.questions.length) * 100;
  };

  const handleAnswerChange = (qid: string, idx: number) => {
    setAnswers(prev => ({ ...prev, [qid]: idx }));
  };

  const loadAttemptCounters = async () => {
    if (!user) return { used: 0, granted: 0 };

    // Used attempts (any submission for this quiz by this user)
    const { count: used, error: usedErr } = await supabase
      .from('submissions')
      .select('id', { head: true, count: 'exact' })
      .eq('type', 'quiz')
      .eq('user_id', user.id)
      .eq('assignment_id', quiz.id);

    if (usedErr) console.error('used attempts error:', usedErr);

    // Granted attempts via request rows in submissions (JSON flag)
    const { count: granted, error: grantErr } = await supabase
      .from('submissions')
      .select('id', { head: true, count: 'exact' })
      .eq('user_id', user.id)
      .eq('assignment_id', quiz.id)
      .contains('submission_data', { request_type: 'additional_attempt', grantApproved: true });

    if (grantErr) console.error('granted attempts error:', grantErr);

    return { used: used || 0, granted: granted || 0 };
  };

  const loadCompletion = async () => {
    if (!user) return;
    // Consider completed only when latest approved quiz submission is >= passingScore
    const { data, error } = await supabase
      .from('submissions')
      .select('status, score')
      .eq('type', 'quiz')
      .eq('user_id', user.id)
      .eq('assignment_id', quiz.id)
      .order('submitted_at', { ascending: false })
      .limit(1);

    if (!error) {
      const rec = data?.[0];
      const passed = typeof rec?.score === 'number' && rec.score >= quiz.passingScore;
      setIsCompleted(!!rec && rec.status === 'approved' && passed);
    }
  };

  useEffect(() => {
    (async () => {
      if (!user) return;
      const { used, granted } = await loadAttemptCounters();
      setAttemptUsed(used);
      setAttemptGranted(granted);
      await loadCompletion();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, quiz.id]);

  const submitQuizOnce = async () => {
    if (!user) {
      toast({ title: 'Please log in', description: 'You must be logged in to submit.', variant: 'destructive' });
      return;
    }

    // Defensive re-check from DB right before insert
    const { used, granted } = await loadAttemptCounters();
    const limit = BASE_MAX + granted;
    if (used >= limit) {
      toast({
        title: 'No attempts left',
        description: 'You have reached the maximum number of attempts for this quiz.',
        variant: 'destructive',
      });
      return;
    }

    setBusy(true);
    try {
      const score = calculateScore();
      const { data: submission, error } = await supabase
        .from('submissions')
        .insert({
          user_id: user.id,
          course_id: courseId,
          assignment_id: quiz.id,
          type: 'quiz',
          score,
          status: 'pending', // admin will approve/reject
          submission_data: {
            answers,
            assignmentTitle: quiz.title,
            courseName,
            moduleId,
            passed: score >= quiz.passingScore,
          },
          submitted_at: new Date().toISOString(),
        })
        .select('id')
        .single();

      if (error) {
        console.error('insert error:', error);
        toast({ title: 'Error', description: 'Could not submit quiz.', variant: 'destructive' });
        return;
      }

      // Refresh counters so a reload shows correct state
      const latest = await loadAttemptCounters();
      setAttemptUsed(latest.used);
      setAttemptGranted(latest.granted);
      await loadCompletion();
      if (submission?.id) {
        void notifyAdminTelegram({
          type: 'quiz_submitted',
          submissionId: submission.id,
        });
      }

      setShowResults(true);
      toast({
        title: 'Quiz submitted!',
        description: `You scored ${score.toFixed(2)}%. ${score >= quiz.passingScore ? 'You passed!' : 'You failed.'}`,
      });
    } finally {
      setBusy(false);
    }
  };

  const resetForReview = () => {
    setShowResults(false);
  };

  return (
    <Card className="w-full">
      <CardContent className="p-4">
        <h3 className="text-lg font-semibold mb-4">{quiz.title}</h3>
        <p className="text-sm text-gray-500 mb-4">{quiz.description}</p>

        {showResults && (
          <div className="mb-4">
            <p className="text-gray-700">You can review your selections below.</p>
            <Button onClick={resetForReview} className="mt-2">
              Review Quiz
            </Button>
          </div>
        )}

        {quiz.questions.map((q) => (
          <div key={q.id} className="mb-4">
            <p className="font-medium">{q.question}</p>
            <div className="space-y-2">
              {q.options.map((opt, idx) => (
                <label key={idx} className="flex items-center space-x-2">
                  <input
                    type="radio"
                    name={`question-${q.id}`}
                    value={idx}
                    checked={answers[q.id] === idx}
                    onChange={() => handleAnswerChange(q.id, idx)}
                    disabled={!canAttempt || busy}
                    className="disabled:opacity-50 cursor-pointer"
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </div>
        ))}

        {canAttempt ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button disabled={!canAttempt || busy} className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-lg">
                {busy ? 'Submitting…' : 'Submit Quiz'}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Submit your answers?</AlertDialogTitle>
                <AlertDialogDescription>This will record an attempt in the database.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
                <AlertDialogAction disabled={busy} onClick={submitQuizOnce}>
                  Submit
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <div>
            {isCompleted ? (
              <p className="text-green-600 font-semibold">You have completed this quiz.</p>
            ) : (
              <p className="text-red-600 font-semibold">You have reached the maximum number of attempts for this quiz.</p>
            )}
          </div>
        )}

        <div className="mt-4 text-xs text-gray-500">
          Attempts used: {attemptUsed} / {effectiveMax}
          {attemptGranted > 0 ? ` (extra granted: ${attemptGranted})` : ''}
        </div>
      </CardContent>
    </Card>
  );
};

export default QuizButton;
