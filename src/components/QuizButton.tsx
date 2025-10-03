import React, { useState, useEffect } from 'react';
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
} from "@/components/ui/alert-dialog"

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number; // Index of correct answer (0-3)
}

interface Quiz {
  id: string;
  title: string;
  description: string;
  questions: QuizQuestion[];
  passingScore: number; // Minimum score to pass (out of 100)
  isLocked?: boolean; // New field for access control
}

interface QuizButtonProps {
  quiz: Quiz;
  courseId: string;
  courseName: string;
}

const QuizButton = ({ quiz, courseId, courseName, moduleId }: QuizButtonProps & { moduleId: string }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [userAnswers, setUserAnswers] = useState<{[key: string]: number}>({});
  const [showResults, setShowResults] = useState(false);
  const [currentAttempts, setCurrentAttempts] = useState(0);
  const [quizCompleted, setQuizCompleted] = useState(false);

  useEffect(() => {
    // Load previous answers from localStorage if available
    const storedAnswers = localStorage.getItem(`quizAnswers-${quiz.id}-${user?.id}`);
    if (storedAnswers) {
      setUserAnswers(JSON.parse(storedAnswers));
    }

    // Load attempt count from localStorage
    const storedAttempts = localStorage.getItem(`quizAttempts-${quiz.id}-${user?.id}`);
    if (storedAttempts) {
      setCurrentAttempts(parseInt(storedAttempts, 10));
    }

    // Load quiz completion status from localStorage
    const storedCompletion = localStorage.getItem(`quizCompleted-${quiz.id}-${user?.id}`);
    if (storedCompletion === 'true') {
      setQuizCompleted(true);
    }
  }, [quiz.id, user?.id]);

  useEffect(() => {
    // Save answers to localStorage whenever they change
    localStorage.setItem(`quizAnswers-${quiz.id}-${user?.id}`, JSON.stringify(userAnswers));
  }, [userAnswers, quiz.id, user?.id]);

  useEffect(() => {
    // Save attempt count to localStorage whenever it changes
    localStorage.setItem(`quizAttempts-${quiz.id}-${user?.id}`, currentAttempts.toString());
  }, [currentAttempts, quiz.id, user?.id]);

  useEffect(() => {
    // Save quiz completion status to localStorage whenever it changes
    localStorage.setItem(`quizCompleted-${quiz.id}-${user?.id}`, quizCompleted.toString());
  }, [quizCompleted, quiz.id, user?.id]);

  const handleAnswerChange = (questionId: string, answerIndex: number) => {
    setUserAnswers(prev => ({ ...prev, [questionId]: answerIndex }));
  };

  const calculateScore = () => {
    let score = 0;
    quiz.questions.forEach(question => {
      if (userAnswers[question.id] === question.correctAnswer) {
        score++;
      }
    });
    return (score / quiz.questions.length) * 100;
  };

  const handleSubmitQuiz = () => {
    if (!user) {
      toast({
        title: "Please log in",
        description: "You need to be logged in to submit quizzes.",
        variant: "destructive"
      });
      return;
    }

    const finalScore = calculateScore();
    setCurrentAttempts(prev => prev + 1);

    const submission = {
      id: `quiz-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      courseId,
      courseName,
      moduleId, // Include moduleId
      assignmentId: quiz.id,
      assignmentTitle: quiz.title,
      type: 'quiz',
      answers: userAnswers,
      score: finalScore,
      passed: finalScore >= quiz.passingScore,
      attemptCount: currentAttempts,
      maxAttempts: 3,
      submissionDate: new Date().toISOString(),
      status: 'pending'
    };

    // Retrieve existing submissions from local storage
    const storedSubmissions = JSON.parse(localStorage.getItem('submissions') || '[]');

    // Add the new submission to the array
    storedSubmissions.push(submission);

    // Save the updated submissions array back to local storage
    localStorage.setItem('submissions', JSON.stringify(storedSubmissions));

    // Clear answers after submission
    setUserAnswers({});
    localStorage.removeItem(`quizAnswers-${quiz.id}-${user?.id}`);

    // Mark quiz as completed if passed or attempts are over
    if (finalScore >= quiz.passingScore || currentAttempts >= 3) {
      setQuizCompleted(true);
      localStorage.setItem(`quizCompleted-${quiz.id}-${user?.id}`, 'true');
    }

    setShowResults(true);

    toast({
      title: "Quiz Submitted!",
      description: `You scored ${finalScore.toFixed(2)}%. ${finalScore >= quiz.passingScore ? 'You passed!' : 'You failed.'}`,
    });
  };

  const resetQuiz = () => {
    setShowResults(false);
    setUserAnswers({});
    localStorage.removeItem(`quizAnswers-${quiz.id}-${user?.id}`);
  };

  const canAttemptQuiz = !quizCompleted && currentAttempts < 3;

  return (
    <Card className="w-full">
      <CardContent className="p-4">
        <h3 className="text-lg font-semibold mb-4">{quiz.title}</h3>
        <p className="text-sm text-gray-500 mb-4">{quiz.description}</p>

        {showResults ? (
          <div className="mb-4">
            <p className="text-gray-700">
              You scored {calculateScore().toFixed(2)}%.
            </p>
            {calculateScore() >= quiz.passingScore ? (
              <p className="text-green-600 font-semibold">You passed!</p>
            ) : (
              <p className="text-red-600 font-semibold">You failed.</p>
            )}
            <Button onClick={resetQuiz} className="mt-2">
              Review Quiz
            </Button>
          </div>
        ) : (
          <>
            {quiz.questions.map((question) => (
              <div key={question.id} className="mb-4">
                <p className="font-medium">{question.question}</p>
                <div className="space-y-2">
                  {question.options.map((option, index) => (
                    <label key={index} className="flex items-center space-x-2">
                      <input
                        type="radio"
                        name={`question-${question.id}`}
                        value={index}
                        checked={userAnswers[question.id] === index}
                        onChange={() => handleAnswerChange(question.id, index)}
                        disabled={!canAttemptQuiz}
                        className="disabled:opacity-50 cursor-pointer"
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}

            {canAttemptQuiz ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button onClick={handleSubmitQuiz} disabled={!canAttemptQuiz} className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-lg">
                    Submit Quiz
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure you want to submit?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleSubmitQuiz}>Submit</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : (
              <div>
                {quizCompleted ? (
                  <p className="text-green-600 font-semibold">You have completed this quiz.</p>
                ) : (
                  <p className="text-red-600 font-semibold">You have reached the maximum number of attempts for this quiz.</p>
                )}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default QuizButton;
