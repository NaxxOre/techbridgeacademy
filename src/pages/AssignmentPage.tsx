import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import {
  ArrowLeft,
  Upload,
  CheckCircle,
  AlertTriangle,
  Clock,
  FileText,
  HelpCircle,
  MessageSquare,
  Link as LinkIcon,
} from "lucide-react";
import { useCourseContext } from "@/contexts/CourseContext";
import { useAuth } from "@/contexts/AuthContext";
import Navbar from "@/components/Navbar";
import { notifyAdminTelegram } from "@/lib/telegramNotifications";

// ---------- Link helpers ----------
const normalizeUrl = (u?: string | null) => {
  if (!u) return "";
  const trimmed = u.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `http://${trimmed}`;
};
const isHttpUrl = (u?: string | null) => {
  if (!u) return false;
  try {
    const url = new URL(normalizeUrl(u));
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const AssignmentPage = () => {
  const { courseId, assignmentId } = useParams();
  const { getCourse } = useCourseContext();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Shared
  const [submissionStatus, setSubmissionStatus] = useState<string | null>(null);
  const [adminFeedback, setAdminFeedback] = useState<string>("");

  // Assignment fields
  const [submissionText, setSubmissionText] = useState("");
  const [linkUrl, setLinkUrl] = useState<string>("");

  // Quiz fields
  const [quizAnswers, setQuizAnswers] = useState<{ [key: string]: number }>({});
  const [attemptCount, setAttemptCount] = useState(0);
  const [maxAttempts, setMaxAttempts] = useState(2);
  const [passed, setPassed] = useState(false);          // 👈 explicit pass flag
  const [requestStatus, setRequestStatus] = useState<"pending" | "granted" | null>(null);

  const course = getCourse(courseId || "");
  let assignment: any = null;
  let quiz: any = null;
  let currentModule: any = null;
  let isQuiz = false;

  if (course) {
    for (const module of course.modules) {
      const foundAssignment = module.assignments.find((a: any) => a.id === assignmentId);
      if (foundAssignment) {
        assignment = foundAssignment;
        currentModule = module;
        break;
      }
      const foundQuiz = module.quizzes?.find((q: any) => q.id === assignmentId);
      if (foundQuiz) {
        quiz = foundQuiz;
        isQuiz = true;
        currentModule = module;
        break;
      }
    }
  }

  // Load existing submission(s) from Supabase
  useEffect(() => {
    const loadSubmission = async () => {
      if (!user?.id || !assignmentId || !courseId) return;
      try {
        const { supabase } = await import("@/integrations/supabase/client");

        if (isQuiz) {
          // get ALL rows for this quiz (attempts + requests)
          const { data, error } = await supabase
            .from("submissions")
            .select("*")
            .eq("user_id", user.id)
            .eq("assignment_id", assignmentId)
            .eq("course_id", courseId)
            .eq("type", "quiz")
            .order("submitted_at", { ascending: false });

          if (!error && data) {
            // latest request row if exists
            const latestRequest = data.find(
              (r: any) => r.submission_data?.request_type === "additional_attempt"
            );
            if (latestRequest) {
              const granted = !!latestRequest.submission_data?.grantApproved;
              setRequestStatus(granted ? "granted" : "pending");
            } else {
              setRequestStatus(null);
            }

            // latest REAL attempt row (no request_type)
            const latestReal = data.find((r: any) => !r.submission_data?.request_type);
            if (latestReal) {
              const sd: any = latestReal.submission_data || {};
              setSubmissionStatus(latestReal.status);
              setAdminFeedback(latestReal.feedback || "");
              const attempts = Number(sd.attemptCount || 0);
              const maxAtt = Number(sd.maxAttempts || 2);
              setAttemptCount(attempts);
              setMaxAttempts(maxAtt);
              setPassed(!!sd.passed);
              if (sd.answers) setQuizAnswers(sd.answers);
            } else {
              // No attempt yet
              setAttemptCount(0);
              setMaxAttempts(2);
              setPassed(false);
              setSubmissionStatus(null);
              setAdminFeedback("");
            }
          }
        } else {
          // Assignment: just the latest row
          const { data, error } = await supabase
            .from("submissions")
            .select("*")
            .eq("user_id", user.id)
            .eq("assignment_id", assignmentId)
            .eq("course_id", courseId)
            .eq("type", "assignment")
            .order("submitted_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (!error && data) {
            const sd: any = data.submission_data || {};
            setSubmissionStatus(data.status);
            setAdminFeedback(data.feedback || "");
            setSubmissionText(sd.text || "");
            setLinkUrl(sd.link_url || "");
          }
        }
      } catch (err) {
        console.error("Unexpected error loading submission:", err);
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
            <h1 className="text-2xl font-bold mb-4">
              {isQuiz ? "Quiz" : "Assignment"} Not Found
            </h1>
            <p className="text-gray-600">
              The {isQuiz ? "quiz" : "assignment"} you're looking for doesn't exist.
            </p>
            <Button onClick={() => navigate(`/course/${courseId}/learn`)} className="mt-4">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Course
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // quiz helpers
  const attemptsLeft = attemptCount < maxAttempts;        // 👈 true if more tries allowed
  const canShowQuizForm = isQuiz && !passed && attemptsLeft && submissionStatus !== "approved";

  const handleQuizAnswerChange = (questionId: string, answerIndex: number) => {
    setQuizAnswers((prev) => ({ ...prev, [questionId]: answerIndex }));
  };

  const calculateQuizScore = () => {
    if (!quiz) return 0;
    let correct = 0;
    quiz.questions.forEach((q: any) => {
      if (quizAnswers[q.id] === q.correctAnswer) correct++;
    });
    return Math.round((correct / quiz.questions.length) * 100);
  };

  const requestAdditionalAttempt = async () => {
    if (!user || !quiz) return;
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data: submission, error } = await supabase
        .from("submissions")
        .insert({
          user_id: user.id,
          course_id: courseId,
          assignment_id: assignmentId,
          type: "quiz",
          submission_data: {
            request_type: "additional_attempt",
            currentAttempts: attemptCount,
            requestDate: new Date().toISOString(),
            assignmentTitle: quiz.title,
            courseName: course?.title || null,
            moduleId: currentModule?.id || null,
          },
          status: "pending",
        })
        .select("id")
        .single();

      if (error) {
        console.error("Error submitting attempt request:", error);
        toast({ title: "Error", description: "Failed to submit request.", variant: "destructive" });
        return;
      }
      setRequestStatus("pending");
      if (submission?.id) {
        void notifyAdminTelegram({
          type: "quiz_attempt_request_created",
          submissionId: submission.id,
        });
      }
      toast({
        title: "Request Submitted",
        description: "Your request for another attempt was sent.",
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleSubmit = async () => {
    if (!user) {
      toast({ title: "Error", description: "You must be logged in to submit." });
      return;
    }

    if (isQuiz) {
      if (!canShowQuizForm) {
        toast({
          title: "Not allowed",
          description: "You cannot submit the quiz right now.",
          variant: "destructive",
        });
        return;
      }
      if (!quiz || Object.keys(quizAnswers).length !== quiz.questions.length) {
        toast({ title: "Error", description: "Answer all questions before submitting." });
        return;
      }

      const score = calculateQuizScore();
      const didPass = score >= quiz.passingScore;
      const newAttemptCount = attemptCount + 1;

      try {
        const { supabase } = await import("@/integrations/supabase/client");
        const { data: submission, error } = await supabase
          .from("submissions")
          .insert({
            user_id: user.id,
            course_id: courseId,
            assignment_id: assignmentId,
            type: "quiz",
            submission_data: {
              answers: quizAnswers,
              attemptCount: newAttemptCount,
              maxAttempts,
              passed: didPass,
              assignmentTitle: quiz.title,
              courseName: course?.title || null,
              moduleId: currentModule?.id || null,
            },
            score,
            status: "pending",
          })
          .select("id")
          .single();

        if (error) {
          console.error("Error saving quiz submission:", error);
          toast({
            title: "Submission Error",
            description: "Failed to save your quiz.",
            variant: "destructive",
          });
          return;
        }

        // Update UI expectations immediately
        setSubmissionStatus("pending");
        setAttemptCount(newAttemptCount);
        setPassed(didPass);
        if (submission?.id) {
          void notifyAdminTelegram({
            type: "quiz_submitted",
            submissionId: submission.id,
          });
        }

        navigate(`/course/${courseId}/quiz/${assignmentId}/results`);
      } catch (err) {
        console.error("Error submitting quiz:", err);
        toast({ title: "Submission Error", description: "Unexpected error.", variant: "destructive" });
      }
      return;
    }

    // -------- Assignment (text + optional link ONLY) --------
    const normalizedLink = normalizeUrl(linkUrl);
    const hasText = !!submissionText.trim();
    const hasLink = isHttpUrl(normalizedLink);

    if (!hasText && !hasLink) {
      toast({ title: "Error", description: "Provide text or a valid link." });
      return;
    }
    if (linkUrl && !hasLink) {
      toast({ title: "Invalid Link", description: "Enter a valid http(s) link." });
      return;
    }

    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data: submission, error } = await supabase
        .from("submissions")
        .insert({
          user_id: user.id,
          course_id: courseId,
          assignment_id: assignmentId,
          type: "assignment",
          submission_data: {
            assignmentTitle: assignment.title,
            courseName: course?.title || null,
            moduleId: currentModule?.id || null,
            text: submissionText,
            link_url: hasLink ? normalizedLink : null,
            file_url: null,
            file_name: null,
          },
          status: "pending",
        })
        .select("id")
        .single();

      if (error) {
        console.error("Error saving assignment submission:", error);
        toast({
          title: "Submission Error",
          description: "Failed to save your assignment.",
          variant: "destructive",
        });
        return;
      }

      setSubmissionStatus("pending");
      if (submission?.id) {
        void notifyAdminTelegram({
          type: "assignment_submitted",
          submissionId: submission.id,
        });
      }
      toast({
        title: "Assignment submitted!",
        description: hasLink
          ? "Your assignment link has been submitted for review."
          : "Your assignment has been submitted for review.",
      });
    } catch (err) {
      console.error("Error processing submission:", err);
      toast({ title: "Submission Error", description: "Unexpected error.", variant: "destructive" });
    }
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
              <Badge
                className={`${
                  submissionStatus === "approved"
                    ? "bg-green-100 text-green-800"
                    : submissionStatus === "failed" || submissionStatus === "rejected"
                    ? "bg-red-100 text-red-800"
                    : submissionStatus === "pending"
                    ? "bg-blue-100 text-blue-800"
                    : "bg-yellow-100 text-yellow-800"
                }`}
              >
                {submissionStatus === "approved" && (
                  <CheckCircle className="w-4 h-4 mr-1" />
                )}
                {(submissionStatus === "failed" || submissionStatus === "rejected") && (
                  <AlertTriangle className="w-4 h-4 mr-1" />
                )}
                {submissionStatus === "pending" && <Clock className="w-4 h-4 mr-1" />}
                Status: {submissionStatus}
              </Badge>

              {adminFeedback && (
                <Card className="border-l-4 border-l-blue-500 bg-blue-50">
                  <CardContent className="pt-4">
                    <div className="flex items-start space-x-2">
                      <MessageSquare className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <h4 className="font-medium text-blue-900 mb-1">Admin Feedback</h4>
                        <p className="text-blue-800 text-sm whitespace-pre-wrap">
                          {adminFeedback}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>

        {/* QUIZ: form (only when NOT passed and attempts remain and not already approved) */}
        {canShowQuizForm && (
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle className="text-xl">Quiz Questions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {quiz?.questions.map((question: any, index: number) => (
                <div key={question.id} className="space-y-3 pb-4 border-b last:border-b-0">
                  <h3 className="font-medium text-gray-900">
                    {index + 1}. {question.question}
                  </h3>
                  <RadioGroup
                    value={quizAnswers[question.id]?.toString()}
                    onValueChange={(value) =>
                      handleQuizAnswerChange(question.id, parseInt(value))
                    }
                  >
                    {question.options.map((option: string, optionIndex: number) => (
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
              >
                Submit Quiz
              </Button>
            </CardContent>
          </Card>
        )}

        {/* QUIZ: passed but waiting for approval */}
        {isQuiz && passed && submissionStatus !== "approved" && (
          <Card className="border-0 shadow-lg bg-emerald-50">
            <CardContent className="py-10 text-center">
              <CheckCircle className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
              <h3 className="text-xl font-semibold text-emerald-900 mb-1">
                You passed the quiz!
              </h3>
              <p className="text-emerald-800">
                Please wait for your instructor’s approval to unlock the next module.
              </p>
            </CardContent>
          </Card>
        )}

        {/* QUIZ: attempts exhausted (only if NOT passed and no attempts left) */}
        {isQuiz && !passed && !attemptsLeft && (
          <Card className="border-0 shadow-lg bg-amber-50">
            <CardContent className="py-10 text-center">
              <AlertTriangle className="w-10 h-10 text-amber-600 mx-auto mb-3" />
              <h3 className="text-xl font-semibold text-amber-900 mb-1">Attempts exhausted</h3>
              <p className="text-amber-800 mb-6">
                You’ve used {attemptCount} / {maxAttempts} attempts and haven’t passed yet.
              </p>

              {requestStatus === "granted" ? (
                <p className="text-green-700 font-medium">
                  An extra attempt was granted. Reload or go back and re-open the quiz.
                </p>
              ) : requestStatus === "pending" ? (
                <p className="text-blue-700 font-medium">
                  Your request is pending review.
                </p>
              ) : (
                <Button
                  onClick={requestAdditionalAttempt}
                  className="bg-amber-600 hover:bg-amber-700"
                >
                  Request additional attempt
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* ASSIGNMENT */}
        {!isQuiz && (submissionStatus === null || submissionStatus === "rejected") ? (
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle className="text-xl">Assignment Submission</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  {assignment?.uploadField || "Assignment Response"}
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
                  Link to your work (optional)
                </label>
                <div className="flex items-center gap-2">
                  <LinkIcon className="w-5 h-5 text-gray-500" />
                  <input
                    type="url"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://github.com/yourrepo or Google Drive/Dropbox link"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <p className="text-xs text-gray-500">
                  Provide a repository or cloud link. ZIP upload is disabled.
                </p>
              </div>

              <Button
                onClick={handleSubmit}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white rounded-lg"
              >
                <Upload className="w-4 h-4 mr-2" />
                Submit Assignment
              </Button>
            </CardContent>
          </Card>
        ) : !isQuiz && submissionStatus === "pending" ? (
          <Card className="border-0 shadow-lg bg-blue-50">
            <CardContent className="py-12 text-center">
              <Clock className="w-16 h-16 text-blue-600 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-blue-900 mb-2">Assignment Submitted</h3>
              <p className="text-blue-700 mb-6">
                You’ve submitted your assignment. Please wait for your instructor’s review.
              </p>
              <Button
                onClick={() => navigate(`/course/${courseId}/learn`)}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Course
              </Button>
            </CardContent>
          </Card>
        ) : !isQuiz && submissionStatus === "approved" ? (
          <Card className="border-0 shadow-lg bg-green-50">
            <CardContent className="py-12 text-center">
              <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-green-900 mb-2">Assignment Approved!</h3>
              <p className="text-green-700 mb-6">
                Congratulations! Your assignment has been approved by the instructor.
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
        ) : null}

        {/* QUIZ: fully approved */}
        {isQuiz && submissionStatus === "approved" && (
          <Card className="border-0 shadow-lg bg-green-50">
            <CardContent className="py-12 text-center">
              <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-green-900 mb-2">Quiz Completed!</h3>
              <p className="text-green-700 mb-6">
                Congratulations! Your quiz has been approved by the instructor.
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
