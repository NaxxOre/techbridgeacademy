import React, { useEffect, useMemo, useState } from "react";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  CheckCircle, Clock, XCircle, Eye, BookOpen, Users, Download, Link as LinkIcon
} from "lucide-react";
import { useCourseContext } from "@/contexts/CourseContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { notifyAdminTelegram } from "@/lib/telegramNotifications";

type DbStatus = "pending" | "approved" | "rejected" | string;

interface Submission {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  courseId: string;
  courseName: string;
  assignmentId: string;
  assignmentTitle: string;
  type: "assignment" | "quiz";
  submittedAt: string;
  status: DbStatus;                 // raw DB status
  feedback?: string;
  score?: number;
  fileUrl?: string;
  fileName?: string;
  linkUrl?: string;
  content?: string;
  requestType?: "additional_attempt";
  currentAttempts?: number;
  requestDate?: string;
  attemptGranted?: boolean;         // derived from submission_data.grantApproved
}

const SubmissionManager: React.FC = () => {
  const { courses, unlockNextModule } = useCourseContext();
  const { toast } = useToast();

  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>("all");
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [feedback, setFeedback] = useState("");
  const [score, setScore] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<"quizzes" | "assignments" | "requests">("quizzes");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadSubmissions();
  }, []);

  const loadSubmissions = async () => {
    const { data, error } = await supabase
      .from("submissions")
      .select(`*, users!inner(name, email)`)
      .order("submitted_at", { ascending: false });

    if (error) {
      console.error("loadSubmissions error:", error);
      toast({ title: "Error", description: "Failed to load submissions.", variant: "destructive" });
      return;
    }

    const transformed: Submission[] = (data || []).map((sub: any) => {
      const sd = sub.submission_data || {};
      return {
        id: sub.id,
        userId: sub.user_id,
        userName: sub.users?.name || "Unknown User",
        userEmail: sub.users?.email || "unknown@email.com",
        courseId: sub.course_id,
        courseName: sd.courseName || "Course",
        assignmentId: sub.assignment_id,
        assignmentTitle: sd.assignmentTitle || (sub.type === "quiz" ? "Quiz" : "Assignment"),
        type: sub.type,
        submittedAt: sub.submitted_at,
        status: sub.status,
        feedback: sub.feedback ?? undefined,
        score: sub.score ?? undefined,
        fileUrl: sd.file_url,
        fileName: sd.file_name,
        linkUrl: sd.link_url || null,
        content: sd.text || sd.description || sd.content || "",
        requestType: sd.request_type === "additional_attempt" ? "additional_attempt" : undefined,
        currentAttempts: sd.currentAttempts,
        requestDate: sd.requestDate,
        attemptGranted: !!sd.grantApproved, // 👈 drive the “Granted” label from this flag
      };
    });

    setSubmissions(transformed);
  };

  // ---------- filters ----------
  const filtered = useMemo(
    () => (selectedCourse === "all" ? submissions : submissions.filter((s) => s.courseId === selectedCourse)),
    [submissions, selectedCourse]
  );

  const quizSubs        = filtered.filter((s) => s.type === "quiz" && !s.requestType);
  const assignmentSubs  = filtered.filter((s) => s.type === "assignment");
  const attemptRequests = filtered.filter((s) => s.requestType === "additional_attempt");

  // ---------- badge helpers (render "Granted" nicely) ----------
  const getDisplayStatus = (s: Submission): { text: string; tone: "green" | "red" | "yellow" } => {
    if (s.requestType === "additional_attempt" && s.attemptGranted) {
      return { text: "granted", tone: "green" }; // UI text
    }
    if (s.status === "approved") return { text: "approved", tone: "green" };
    if (s.status === "rejected") return { text: "rejected", tone: "red" };
    return { text: "pending", tone: "yellow" };
  };

  const renderStatusBadge = (s: Submission) => {
    const d = getDisplayStatus(s);
    const cls =
      d.tone === "green"
        ? "bg-green-100 text-green-800"
        : d.tone === "red"
        ? "bg-red-100 text-red-800"
        : "bg-yellow-100 text-yellow-800";
    const Icon = d.tone === "green" ? CheckCircle : d.tone === "red" ? XCircle : Clock;
    return (
      <Badge className={`text-xs rounded-lg ${cls}`}>
        <Icon className="w-4 h-4" />
        <span className="ml-1 capitalize">{d.text}</span>
      </Badge>
    );
  };

  // ---------- downloads ----------
  const downloadFile = async (fileUrl: string, fileName: string) => {
    try {
      const resp = await fetch(fileUrl);
      const blob = await resp.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (e) {
      console.error(e);
      toast({ title: "Download Error", description: "Failed to download file.", variant: "destructive" });
    }
  };

  // ---------- approve/reject normal submissions ----------
  const updateSubmissionStatus = async (
    submissionId: string,
    status: "approved" | "rejected",
    feedbackText?: string,
    maybeScore?: number
  ) => {
    try {
      setBusy(true);
      const target = submissions.find((s) => s.id === submissionId);
      if (!target) return;

      const updatePayload: any = {
        status,
        feedback: feedbackText ?? null,
        reviewed_at: new Date().toISOString(),
      };
      if (status === "approved" && target.type === "quiz" && typeof maybeScore === "number") {
        updatePayload.score = maybeScore;
      }

      const { error } = await supabase.from("submissions").update(updatePayload).eq("id", submissionId);
      if (error) {
        console.error("update error:", error);
        toast({ title: "Error", description: error.message || "Failed to update submission.", variant: "destructive" });
        return;
      }

      if (target.requestType === "additional_attempt") {
        void notifyAdminTelegram({
          type: "quiz_attempt_request_processed",
          submissionId,
        });
      } else {
        void notifyAdminTelegram({
          type: "submission_status_changed",
          submissionId,
        });
      }

      // Unlock next module only for real approvals (not for attempt requests)
      if (status === "approved" && target.requestType !== "additional_attempt") {
        const submission = submissions.find((s) => s.id === submissionId);
        const course = courses.find((c) => c.id === submission?.courseId);
        const currentModule = course?.modules?.find(
          (m: any) =>
            m.assignments?.some((a: any) => a.id === submission?.assignmentId) ||
            m.quizzes?.some((q: any) => q.id === submission?.assignmentId)
        );
        if (submission && currentModule) {
          setTimeout(() => {
            unlockNextModule(submission.courseId, currentModule.id, submission.userId);
          }, 300);
        }
      }

      toast({ title: status === "approved" ? "Submission Approved" : "Submission Rejected" });
      setSelectedSubmission(null);
      setFeedback("");
      setScore(0);
      await loadSubmissions();
    } finally {
      setBusy(false);
    }
  };

  // ---------- GRANT attempt for requests ----------
  const grantAttemptForRequest = async (submissionId: string, feedbackText?: string) => {
    try {
      setBusy(true);

      // 1) Fetch the request row (the row that has request_type)
      const { data: reqRow, error: selErr } = await supabase
        .from("submissions")
        .select("id, user_id, course_id, assignment_id, submission_data, submitted_at")
        .eq("id", submissionId)
        .single();
      if (selErr) throw selErr;

      const sd = (reqRow?.submission_data as any) || {};

      // 2) Mark the request as granted.
      //    IMPORTANT: Use a DB-valid status (usually 'approved'/'rejected'/'pending').
      //    We'll show "Granted" in the UI whenever grantApproved === true.
      const newReqData = {
        ...sd,
        request_type: "additional_attempt",
        grantApproved: true,
        processedAt: new Date().toISOString(),
      };

      const { error: updReqErr } = await supabase
        .from("submissions")
        .update({
          status: "approved",                 // ✅ keep schema-happy
          feedback: feedbackText ?? null,
          submission_data: newReqData,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", submissionId);
      if (updReqErr) throw updReqErr;

      // 3) Bump maxAttempts on latest REAL quiz submission for this user/quiz
      const { data: quizRows, error: quizSelErr } = await supabase
        .from("submissions")
        .select("id, submission_data, submitted_at, type")
        .eq("user_id", reqRow.user_id)
        .eq("course_id", reqRow.course_id)
        .eq("assignment_id", reqRow.assignment_id)
        .eq("type", "quiz")
        .order("submitted_at", { ascending: false })
        .limit(10);
      if (quizSelErr) throw quizSelErr;

      // Find the newest quiz row that is a real attempt (no request_type in submission_data)
      const latestReal = (quizRows || []).find((r: any) => !(r?.submission_data || {}).request_type);
      if (latestReal) {
        const d = latestReal.submission_data || {};
        const currentMax = Number(d.maxAttempts ?? 2);
        const bumped = { ...d, maxAttempts: currentMax + 1 };

        const { error: bumpErr } = await supabase
          .from("submissions")
          .update({ submission_data: bumped })
          .eq("id", latestReal.id);
        if (bumpErr) throw bumpErr;
      }

      void notifyAdminTelegram({
        type: "quiz_attempt_request_processed",
        submissionId,
      });

      toast({ title: "Additional attempt granted" });
      setSelectedSubmission(null);
      setFeedback("");
      await loadSubmissions();
    } catch (e: any) {
      console.error("grantAttemptForRequest error:", e);
      toast({
        title: "Error",
        description: e?.message || "Failed to grant attempt.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  // ---------- list renderer ----------
  const renderList = (list: Submission[]) => {
    if (list.length === 0) {
      return (
        <div className="text-center py-8">
          <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">No items found.</p>
        </div>
      );
    }

    return list.map((s) => (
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
                {renderStatusBadge(s)}
                <Badge className="bg-blue-100 text-blue-800 text-xs rounded-lg">{s.type}</Badge>
                {typeof s.score === "number" && s.type === "quiz" && !s.requestType && (
                  <Badge className="bg-purple-100 text-purple-800 text-xs rounded-lg">Score: {s.score}%</Badge>
                )}
                {s.requestType === "additional_attempt" && (
                  <Badge className="bg-amber-100 text-amber-800 text-xs rounded-lg">
                    Attempt Request
                  </Badge>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              {s.linkUrl && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.open(s.linkUrl!, "_blank")}
                  className="rounded-xl"
                  title={s.linkUrl!}
                >
                  <LinkIcon className="w-4 h-4 mr-1" />
                  Open Link
                </Button>
              )}
              {s.fileUrl && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => downloadFile(s.fileUrl!, s.fileName || "attachment")}
                  className="rounded-xl"
                >
                  <Download className="w-4 h-4 mr-1" />
                  Download
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => setSelectedSubmission(s)} className="rounded-xl">
                <Eye className="w-4 h-4 mr-1" />
                Review
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    ));
  };

  // ---------- component ----------
  return (
    <div className="space-y-6">
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">Submission Management</CardTitle>
          <CardDescription>Review and manage quizzes, assignments, and attempt requests</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <Card className="border border-gray-200 rounded-xl">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Submissions</p>
                    <p className="text-2xl font-bold text-gray-900">{filtered.length}</p>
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
                    <p className="text-2xl font-bold text-gray-900">
                      {filtered.filter((f) => f.status === "pending" && !f.attemptGranted).length}
                    </p>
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
                    <p className="text-2xl font-bold text-gray-900">
                      {filtered.filter((f) => f.status !== "pending" || f.attemptGranted).length}
                    </p>
                  </div>
                  <CheckCircle className="w-8 h-8 text-green-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Course Filter */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Course</label>
            <Select value={selectedCourse} onValueChange={setSelectedCourse}>
              <SelectTrigger className="w-full max-w-md rounded-xl border border-gray-300 bg-white">
                <SelectValue placeholder="Select a course" />
              </SelectTrigger>
              <SelectContent className="bg-white border border-gray-300 rounded-xl shadow-lg z-[1000] max-h-[300px] overflow-y-auto">
                <SelectItem value="all" className="text-gray-900 hover:bg-gray-100 focus:bg-gray-100 cursor-pointer py-2 px-3">
                  All Courses
                </SelectItem>
                {courses.map((c) => (
                  <SelectItem key={c.id} value={c.id} className="text-gray-900 hover:bg-gray-100 focus:bg-gray-100 cursor-pointer py-2 px-3">
                    {c.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
            <TabsList className="rounded-xl">
              <TabsTrigger value="quizzes" className="rounded-xl">Quizzes</TabsTrigger>
              <TabsTrigger value="assignments" className="rounded-xl">Assignments</TabsTrigger>
              <TabsTrigger value="requests" className="rounded-xl">Requests for Attempts</TabsTrigger>
            </TabsList>

            <TabsContent value="quizzes" className="mt-4">{renderList(quizSubs)}</TabsContent>
            <TabsContent value="assignments" className="mt-4">{renderList(assignmentSubs)}</TabsContent>
            <TabsContent value="requests" className="mt-4">{renderList(attemptRequests)}</TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Review Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle>
                {selectedSubmission.requestType === "additional_attempt" ? "Additional Attempt Request" : "Review Submission"}
              </CardTitle>
              <CardDescription>
                {selectedSubmission.requestType === "additional_attempt"
                  ? "Request for additional quiz attempts"
                  : `${selectedSubmission.type === "quiz" ? "Quiz" : "Assignment"}: ${selectedSubmission.assignmentTitle}`}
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

              {selectedSubmission.requestType === "additional_attempt" ? (
                <>
                  <div className="p-3 bg-yellow-50 rounded-lg space-y-2">
                    <p className="font-medium text-yellow-900">Student is requesting additional quiz attempts.</p>
                    <p className="text-sm text-yellow-800">Assignment: {selectedSubmission.assignmentTitle}</p>
                    <p className="text-sm text-yellow-700 mt-2">Granting will add one extra attempt. This does not approve the quiz.</p>
                  </div>

                  <div className="mt-3">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Note to student (optional)</label>
                    <Textarea
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder="Message to include with the grant..."
                      className="rounded-xl"
                      rows={3}
                    />
                  </div>

                  <div className="flex justify-end gap-2 mt-4">
                    <Button
                      variant="outline"
                      onClick={() => { setSelectedSubmission(null); setFeedback(""); }}
                      className="rounded-xl"
                      disabled={busy}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => updateSubmissionStatus(selectedSubmission.id, "rejected", feedback)}
                      className="rounded-xl"
                      disabled={busy}
                    >
                      <XCircle className="w-4 h-4 mr-1" />
                      Reject Request
                    </Button>
                    <Button
                      onClick={() => grantAttemptForRequest(selectedSubmission.id, feedback)}
                      className="bg-green-600 hover:bg-green-700 rounded-xl"
                      disabled={busy}
                    >
                      <CheckCircle className="w-4 h-4 mr-1" />
                      Grant Attempt
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  {selectedSubmission.type === "assignment" && (
                    <div>
                      <h4 className="font-semibold mb-2">Student Response</h4>
                      <div className="p-3 bg-gray-50 rounded-lg whitespace-pre-wrap">
                        {selectedSubmission.content || "No text provided"}
                      </div>
                      {selectedSubmission.linkUrl && (
                        <div className="mt-3">
                          <Button
                            variant="outline"
                            className="rounded-xl"
                            onClick={() => window.open(selectedSubmission.linkUrl!, "_blank")}
                          >
                            <LinkIcon className="w-4 h-4 mr-1" />
                            Open Submitted Link
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  {selectedSubmission.type === "quiz" && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Score (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={score}
                        onChange={(e) => setScore(Number(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Feedback (Optional)</label>
                    <Textarea
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder="Provide feedback to the student..."
                      className="rounded-xl"
                      rows={4}
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => { setSelectedSubmission(null); setFeedback(""); setScore(0); }}
                      className="rounded-xl"
                      disabled={busy}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => updateSubmissionStatus(selectedSubmission.id, "rejected", feedback)}
                      className="rounded-xl"
                      disabled={busy}
                    >
                      <XCircle className="w-4 h-4 mr-1" />
                      Reject
                    </Button>
                    <Button
                      onClick={() =>
                        updateSubmissionStatus(
                          selectedSubmission.id,
                          "approved",
                          feedback,
                          selectedSubmission.type === "quiz" ? score : undefined
                        )
                      }
                      className="bg-green-600 hover:bg-green-700 rounded-xl"
                      disabled={busy}
                    >
                      <CheckCircle className="w-4 h-4 mr-1" />
                      Approve
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default SubmissionManager;
