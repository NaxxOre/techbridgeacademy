import React, { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { CheckCircle, Link as LinkIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { notifyAdminTelegram } from "@/lib/telegramNotifications";

interface Assignment {
  id: string;
  title: string;
  description: string;
  /** if "required", a link is required */
  uploadField?: string;
  isLocked?: boolean;
}

interface AssignmentViewProps {
  assignment: Assignment;
  courseId: string;
  courseName: string;
  moduleId: string;
}

/* ---------- URL helpers ---------- */
const normalizeUrl = (u?: string | null) => {
  if (!u) return "";
  const s = u.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return `http://${s}`;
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

const AssignmentView: React.FC<AssignmentViewProps> = ({
  assignment,
  courseId,
  courseName,
  moduleId,
}) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [textSubmission, setTextSubmission] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // Check if the user already submitted this assignment
  const checkExisting = async () => {
    if (!user) return;
    const { count, error } = await supabase
      .from("submissions")
      .select("id", { head: true, count: "exact" })
      .eq("type", "assignment")
      .eq("user_id", user.id)
      .eq("assignment_id", assignment.id);

    if (error) {
      console.error("checkExisting error:", error);
      return;
    }
    const exists = (count || 0) > 0;
    setAlreadySubmitted(exists);
    if (exists) setShowSuccess(true);
  };

  useEffect(() => {
    checkExisting();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, assignment.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast({
        title: "Please log in",
        description: "You need to be logged in to submit assignments.",
        variant: "destructive",
      });
      return;
    }

    // Re-check just before insert to avoid duplicates
    await checkExisting();
    if (alreadySubmitted) {
      setShowSuccess(true);
      return;
    }

    const normalizedLink = normalizeUrl(linkUrl);
    const hasValidLink = isHttpUrl(normalizedLink);

    // If your assignment previously required "upload", we now interpret it as "link required"
    if (assignment.uploadField === "required" && !hasValidLink) {
      toast({
        title: "Link required",
        description: "Please provide a valid link to your work.",
        variant: "destructive",
      });
      return;
    }

    if (!textSubmission.trim() && !hasValidLink) {
      toast({
        title: "Missing content",
        description: "Write your answer and/or provide a valid link.",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      const { data: submission, error: dbErr } = await supabase
        .from("submissions")
        .insert({
          user_id: user.id,
          course_id: courseId,
          assignment_id: assignment.id,
          type: "assignment",
          status: "pending",
          submitted_at: new Date().toISOString(),
          submission_data: {
            assignmentTitle: assignment.title,
            courseName,
            moduleId,
            text: textSubmission,
            // keep file fields in payload as null so admin UI remains compatible
            file_url: null,
            file_name: null,
            link_url: hasValidLink ? normalizedLink : null,
          },
        })
        .select("id")
        .single();

      if (dbErr) {
        console.error("insert error:", dbErr);
        toast({
          title: "Submission error",
          description: "Failed to save submission. Please try again.",
          variant: "destructive",
        });
        return;
      }

      setAlreadySubmitted(true);
      setShowSuccess(true);
      if (submission?.id) {
        void notifyAdminTelegram({
          type: "assignment_submitted",
          submissionId: submission.id,
        });
      }

      toast({
        title: "Assignment submitted!",
        description: hasValidLink
          ? "Your assignment link has been submitted for review."
          : "Your assignment has been submitted for review.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const SuccessPanel = (
    <div className="p-4 rounded-lg bg-green-50 border border-green-200 flex items-start gap-3">
      <CheckCircle className="w-5 h-5 mt-0.5 text-green-600" />
      <div className="flex-1">
        <p className="font-semibold text-green-900">Submitted successfully</p>
        <p className="text-green-800 text-sm">
          You’ve submitted this assignment. Please wait for your instructor’s review.
        </p>
      </div>
      <div className="flex gap-2">
        <Button
          variant="outline"
          className="rounded-xl"
          onClick={() => navigate("/dashboard")}
        >
          Go to Dashboard
        </Button>
      </div>
    </div>
  );

  return (
    <Card className="border-0 shadow-lg rounded-2xl">
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-gray-900">Assignment Submission</CardTitle>
        <CardDescription>{assignment.title}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {alreadySubmitted || showSuccess ? (
          <>{SuccessPanel}</>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* 1. Text response */}
            <div>
              <Label htmlFor="submissionText">1</Label>
              <Textarea
                id="submissionText"
                placeholder="Type your answer/notes…"
                value={textSubmission}
                onChange={(e) => setTextSubmission(e.target.value)}
                className="rounded-xl mt-1"
                disabled={submitting}
              />
            </div>

            {/* 2. Link only (ZIP removed) */}
            <div>
              <Label htmlFor="workLink" className="flex items-center gap-2">
                <LinkIcon className="w-4 h-4" />
                Link to your work {assignment.uploadField === "required" ? "(Required)" : "(Optional)"}
              </Label>
              <Input
                id="workLink"
                type="url"
                placeholder="https://github.com/your-repo or cloud drive link"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                className="rounded-xl mt-2"
                disabled={submitting}
              />
              <p className="text-xs text-gray-500 mt-1">
                Provide a repository or cloud link. ZIP upload has been disabled for this assignment.
              </p>
            </div>

            {/* Submit */}
            <Button
              type="submit"
              className="w-full bg-[#7B2CF5] hover:bg-[#6923d1]"
              disabled={submitting}
            >
              {submitting ? "Submitting…" : "Submit Assignment"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
};

export default AssignmentView;
