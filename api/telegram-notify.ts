import { createClient } from "@supabase/supabase-js";

type NotificationRequest =
  | { type: "enrollment_request_created"; requestId: string }
  | { type: "enrollment_request_status_changed"; requestId: string }
  | { type: "payment_order_created"; orderId: string }
  | { type: "payment_order_status_changed"; orderId: string }
  | { type: "assignment_submitted"; submissionId: string }
  | { type: "quiz_submitted"; submissionId: string }
  | { type: "quiz_attempt_request_created"; submissionId: string }
  | { type: "submission_status_changed"; submissionId: string }
  | { type: "quiz_attempt_request_processed"; submissionId: string }
  | { type: "module_unlocked"; courseId: string; moduleId: string; userId: string }
  | { type: "certificate_issued"; certificateId: string };

type DeliveryChannel = "telegram_admin" | "telegram_student";

type DeliveryTarget = {
  channel: DeliveryChannel;
  chatIds: string[];
  label?: string;
};

type EventContext = {
  eventKey: string;
  eventType: NotificationRequest["type"];
  text: string;
  payload: Record<string, unknown>;
  target: DeliveryTarget;
};

type DeliveryResult = {
  eventKey: string;
  eventType: NotificationRequest["type"];
  channel: DeliveryChannel;
  status: "sent" | "failed" | "deduped";
  reason?: string;
  target?: string;
  sentCount?: number;
};

type SubmissionSnapshot = {
  submission: {
    id: string;
    user_id: string;
    course_id: string;
    assignment_id: string;
    type: string;
    score: number | null;
    status: string;
    feedback: string | null;
    submitted_at: string;
    reviewed_at: string | null;
    submission_data: Record<string, unknown>;
  };
  user: {
    name: string | null;
    email: string | null;
  };
  courseTitle: string;
  contentTitle: string;
};

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_ADMIN_CHAT_IDS = process.env.TELEGRAM_ADMIN_CHAT_IDS;

const supabase =
  SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

function json(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status });
}

function getAdminTarget(): DeliveryTarget {
  return {
    channel: "telegram_admin",
    chatIds: (TELEGRAM_ADMIN_CHAT_IDS || "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
    label: "admin",
  };
}

function formatDate(value?: string | null) {
  if (!value) return "unknown";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString();
}

function withChannelSuffix(base: string, channel: DeliveryChannel) {
  return `${base}:${channel === "telegram_admin" ? "admin" : "student"}`;
}

async function insertNotificationLog(
  eventKey: string,
  eventType: string,
  channel: DeliveryChannel,
  payload: Record<string, unknown>
) {
  if (!supabase) return { shouldSend: false, reason: "missing_supabase_env" as const };

  const { error } = await supabase.from("telegram_notification_logs").insert({
    event_key: eventKey,
    event_type: eventType,
    channel,
    delivery_status: "pending",
    payload,
  });

  if (!error) return { shouldSend: true };
  if (error.code === "23505") return { shouldSend: false, reason: "duplicate" as const };
  if (error.code === "42P01") return { shouldSend: true };

  return { shouldSend: false, reason: error.message };
}

async function updateNotificationLog(
  eventKey: string,
  deliveryStatus: "sent" | "failed",
  details: Record<string, unknown>
) {
  if (!supabase) return;

  await supabase
    .from("telegram_notification_logs")
    .update({
      delivery_status: deliveryStatus,
      sent_at: deliveryStatus === "sent" ? new Date().toISOString() : null,
      last_error: deliveryStatus === "failed" ? String(details.error || "unknown_error") : null,
      provider_response: details,
    })
    .eq("event_key", eventKey);
}

async function sendTelegramMessage(chatId: string, text: string) {
  if (!TELEGRAM_BOT_TOKEN) {
    throw new Error("Missing TELEGRAM_BOT_TOKEN");
  }

  const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    }),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !data?.ok) {
    throw new Error(data?.description || `Telegram API error (${response.status})`);
  }

  return data;
}

async function resolveStudentTargetByEmail(email?: string | null, fallbackLabel?: string): Promise<DeliveryTarget> {
  if (!supabase || !email) {
    return { channel: "telegram_student", chatIds: [], label: fallbackLabel || email || "student" };
  }

  const { data, error } = await supabase
    .from("telegram_verifications")
    .select("chat_id, tg_username, verified_at, created_at")
    .eq("email", email)
    .eq("status", "verified")
    .not("chat_id", "is", null)
    .order("verified_at", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    if (error.code === "42P01") {
      throw new Error("telegram_verifications table is missing");
    }
    throw new Error(error.message);
  }

  return {
    channel: "telegram_student",
    chatIds: data?.chat_id ? [String(data.chat_id)] : [],
    label: data?.tg_username ? `@${data.tg_username}` : fallbackLabel || email,
  };
}

async function resolveStudentTargetByUserId(userId: string): Promise<DeliveryTarget> {
  if (!supabase) return { channel: "telegram_student", chatIds: [], label: userId };

  const { data: user, error } = await supabase
    .from("users")
    .select("email, name")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);

  return resolveStudentTargetByEmail(user?.email, user?.name || userId);
}

async function fetchCourseTitle(courseId: string) {
  if (!supabase) return courseId;
  const { data } = await supabase.from("courses").select("title").eq("id", courseId).maybeSingle();
  return data?.title || courseId;
}

async function fetchContentTitle(type: string, assignmentId: string) {
  if (!supabase) return assignmentId;
  const table = type === "quiz" ? "quizzes" : "assignments";
  const { data } = await supabase.from(table).select("title").eq("id", assignmentId).maybeSingle();
  return data?.title || assignmentId;
}

async function loadSubmissionSnapshot(submissionId: string): Promise<SubmissionSnapshot | null> {
  if (!supabase) return null;

  const { data: submission, error: submissionError } = await supabase
    .from("submissions")
    .select("id, user_id, course_id, assignment_id, type, score, status, feedback, submitted_at, reviewed_at, submission_data")
    .eq("id", submissionId)
    .maybeSingle();

  if (submissionError) throw new Error(submissionError.message);
  if (!submission) return null;

  const details = ((submission.submission_data as Record<string, unknown> | null) || {}) as Record<string, unknown>;

  const { data: user } = await supabase
    .from("users")
    .select("name, email")
    .eq("id", submission.user_id)
    .maybeSingle();

  const courseTitle =
    typeof details.courseName === "string" && details.courseName.trim()
      ? details.courseName
      : await fetchCourseTitle(submission.course_id);

  const contentTitle =
    typeof details.assignmentTitle === "string" && details.assignmentTitle.trim()
      ? details.assignmentTitle
      : await fetchContentTitle(submission.type, submission.assignment_id);

  return {
    submission: {
      id: submission.id,
      user_id: submission.user_id,
      course_id: submission.course_id,
      assignment_id: submission.assignment_id,
      type: submission.type,
      score: submission.score,
      status: submission.status,
      feedback: submission.feedback,
      submitted_at: submission.submitted_at,
      reviewed_at: submission.reviewed_at,
      submission_data: details,
    },
    user: {
      name: user?.name || null,
      email: user?.email || null,
    },
    courseTitle,
    contentTitle,
  };
}

async function buildEnrollmentRequestCreatedContext(requestId: string): Promise<EventContext | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("enrollment_requests")
    .select("id, course_id, course_title, user_name, user_email, status, request_date")
    .eq("id", requestId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const target = getAdminTarget();
  return {
    eventKey: withChannelSuffix(`enrollment_request_created:${data.id}`, target.channel),
    eventType: "enrollment_request_created",
    text: [
      "New course enrollment request",
      `Course: ${data.course_title || data.course_id}`,
      `Student: ${data.user_name}`,
      `Email: ${data.user_email}`,
      `Status: ${data.status}`,
      `Requested: ${formatDate(data.request_date)}`,
      `Request ID: ${data.id}`,
    ].join("\n"),
    payload: data,
    target,
  };
}

async function buildEnrollmentRequestStatusContext(requestId: string): Promise<EventContext | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("enrollment_requests")
    .select("id, course_id, course_title, user_name, user_email, status, request_date")
    .eq("id", requestId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const target = await resolveStudentTargetByEmail(data.user_email, data.user_name);
  const approved = data.status === "approved";

  return {
    eventKey: withChannelSuffix(`enrollment_request_status_changed:${data.id}`, target.channel),
    eventType: "enrollment_request_status_changed",
    text: [
      approved ? "Course access approved" : "Enrollment request update",
      approved
        ? `Your enrollment for "${data.course_title || data.course_id}" has been approved. You can now access the course.`
        : `Your enrollment for "${data.course_title || data.course_id}" was rejected. Please contact admin for help.`,
      `Requested: ${formatDate(data.request_date)}`,
      `Status: ${data.status}`,
    ].join("\n"),
    payload: data,
    target,
  };
}

async function buildPaymentOrderCreatedContexts(orderId: string): Promise<EventContext[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("payment_orders")
    .select(
      "id, course_id, course_title, course_price, student_name, student_email, student_phone, status, submitted_at, additional_data"
    )
    .eq("id", orderId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return [];

  const adminTarget = getAdminTarget();
  const studentTarget = await resolveStudentTargetByEmail(data.student_email, data.student_name);

  return [
    {
      eventKey: withChannelSuffix(`payment_order_created:${data.id}`, adminTarget.channel),
      eventType: "payment_order_created",
      text: [
        "New payment submission",
        `Course: ${data.course_title || data.course_id}`,
        `Price: ${data.course_price}`,
        `Student: ${data.student_name}`,
        `Email: ${data.student_email}`,
        `Phone: ${data.student_phone || "-"}`,
        `Status: ${data.status}`,
        `Submitted: ${formatDate(data.submitted_at)}`,
        `Order ID: ${data.id}`,
      ].join("\n"),
      payload: data as Record<string, unknown>,
      target: adminTarget,
    },
    {
      eventKey: withChannelSuffix(`payment_order_created:${data.id}`, studentTarget.channel),
      eventType: "payment_order_created",
      text: [
        "Payment submitted successfully",
        `Course: ${data.course_title || data.course_id}`,
        `Amount: ${data.course_price}`,
        "Your payment proof has been submitted and is waiting for admin review.",
        `Submitted: ${formatDate(data.submitted_at)}`,
        `Status: ${data.status}`,
      ].join("\n"),
      payload: data as Record<string, unknown>,
      target: studentTarget,
    },
  ];
}

async function buildPaymentOrderStatusContext(orderId: string): Promise<EventContext | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("payment_orders")
    .select("id, course_id, course_title, course_price, student_name, student_email, status, submitted_at, reviewed_at")
    .eq("id", orderId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const target = await resolveStudentTargetByEmail(data.student_email, data.student_name);
  const approved = data.status === "approved";

  return {
    eventKey: withChannelSuffix(`payment_order_status_changed:${data.id}`, target.channel),
    eventType: "payment_order_status_changed",
    text: [
      approved ? "Payment approved" : "Payment update",
      approved
        ? `Your payment for "${data.course_title || data.course_id}" has been approved. Course access has been granted.`
        : `Your payment for "${data.course_title || data.course_id}" was rejected. Please contact admin.`,
      `Amount: ${data.course_price}`,
      `Reviewed: ${formatDate(data.reviewed_at)}`,
      `Status: ${data.status}`,
    ].join("\n"),
    payload: data,
    target,
  };
}

async function buildSubmissionCreatedContext(
  submissionId: string,
  eventType: "assignment_submitted" | "quiz_submitted" | "quiz_attempt_request_created"
): Promise<EventContext | null> {
  const snapshot = await loadSubmissionSnapshot(submissionId);
  if (!snapshot) return null;

  const heading =
    eventType === "assignment_submitted"
      ? "New assignment submission"
      : eventType === "quiz_submitted"
        ? "New quiz submission"
        : "New quiz attempt request";

  const extraLine =
    eventType === "quiz_submitted"
      ? `Score: ${snapshot.submission.score ?? "-"}`
      : eventType === "quiz_attempt_request_created"
        ? `Attempts used: ${snapshot.submission.submission_data.currentAttempts ?? "-"}`
        : null;

  const target = getAdminTarget();

  return {
    eventKey: withChannelSuffix(`${eventType}:${snapshot.submission.id}`, target.channel),
    eventType,
    text: [
      heading,
      `Course: ${snapshot.courseTitle}`,
      `${snapshot.submission.type === "quiz" ? "Quiz" : "Assignment"}: ${snapshot.contentTitle}`,
      `Student: ${snapshot.user.name || snapshot.submission.user_id}`,
      `Email: ${snapshot.user.email || "-"}`,
      `Status: ${snapshot.submission.status}`,
      extraLine,
      `Submitted: ${formatDate(snapshot.submission.submitted_at)}`,
      `Submission ID: ${snapshot.submission.id}`,
    ]
      .filter(Boolean)
      .join("\n"),
    payload: {
      ...snapshot.submission,
      student_name: snapshot.user.name,
      student_email: snapshot.user.email,
      course_title: snapshot.courseTitle,
      content_title: snapshot.contentTitle,
    },
    target,
  };
}

async function buildSubmissionStatusContext(submissionId: string): Promise<EventContext | null> {
  const snapshot = await loadSubmissionSnapshot(submissionId);
  if (!snapshot) return null;

  const target = await resolveStudentTargetByEmail(snapshot.user.email, snapshot.user.name || snapshot.submission.user_id);
  const approved = snapshot.submission.status === "approved";
  const isQuiz = snapshot.submission.type === "quiz";
  const feedbackLine = snapshot.submission.feedback
    ? `Feedback: ${snapshot.submission.feedback}`
    : approved
      ? "Feedback: None"
      : "Feedback: Please contact admin for more details.";
  const scoreLine = isQuiz ? `Score: ${snapshot.submission.score ?? "-"}` : null;

  return {
    eventKey: withChannelSuffix(`submission_status_changed:${snapshot.submission.id}`, target.channel),
    eventType: "submission_status_changed",
    text: [
      approved ? `${isQuiz ? "Quiz" : "Assignment"} approved` : `${isQuiz ? "Quiz" : "Assignment"} rejected`,
      approved
        ? `Your ${isQuiz ? "quiz" : "assignment"} "${snapshot.contentTitle}" in "${snapshot.courseTitle}" has been approved.`
        : `Your ${isQuiz ? "quiz" : "assignment"} "${snapshot.contentTitle}" in "${snapshot.courseTitle}" was rejected.`,
      scoreLine,
      feedbackLine,
      `Reviewed: ${formatDate(snapshot.submission.reviewed_at)}`,
      `Status: ${snapshot.submission.status}`,
    ]
      .filter(Boolean)
      .join("\n"),
    payload: {
      ...snapshot.submission,
      student_name: snapshot.user.name,
      student_email: snapshot.user.email,
      course_title: snapshot.courseTitle,
      content_title: snapshot.contentTitle,
    },
    target,
  };
}

async function buildQuizAttemptRequestProcessedContext(submissionId: string): Promise<EventContext | null> {
  const snapshot = await loadSubmissionSnapshot(submissionId);
  if (!snapshot) return null;

  const granted = !!snapshot.submission.submission_data.grantApproved && snapshot.submission.status === "approved";
  const target = await resolveStudentTargetByEmail(snapshot.user.email, snapshot.user.name || snapshot.submission.user_id);

  return {
    eventKey: withChannelSuffix(`quiz_attempt_request_processed:${snapshot.submission.id}`, target.channel),
    eventType: "quiz_attempt_request_processed",
    text: [
      granted ? "Additional quiz attempt granted" : "Quiz attempt request update",
      granted
        ? `Your request for another attempt on "${snapshot.contentTitle}" in "${snapshot.courseTitle}" was approved. You can try again now.`
        : `Your request for another attempt on "${snapshot.contentTitle}" in "${snapshot.courseTitle}" was rejected.`,
      snapshot.submission.feedback
        ? `Feedback: ${snapshot.submission.feedback}`
        : granted
          ? "Feedback: None"
          : "Feedback: Please contact admin for more details.",
      `Reviewed: ${formatDate(snapshot.submission.reviewed_at)}`,
      `Status: ${snapshot.submission.status}`,
    ].join("\n"),
    payload: {
      ...snapshot.submission,
      student_name: snapshot.user.name,
      student_email: snapshot.user.email,
      course_title: snapshot.courseTitle,
      content_title: snapshot.contentTitle,
    },
    target,
  };
}

async function buildModuleUnlockedContext(courseId: string, moduleId: string, userId: string): Promise<EventContext | null> {
  if (!supabase) return null;

  const [courseTitle, target] = await Promise.all([
    fetchCourseTitle(courseId),
    resolveStudentTargetByUserId(userId),
  ]);

  const { data: module } = await supabase
    .from("modules")
    .select("id, name, module_order")
    .eq("id", moduleId)
    .maybeSingle();

  return {
    eventKey: withChannelSuffix(`module_unlocked:${userId}:${moduleId}`, target.channel),
    eventType: "module_unlocked",
    text: [
      "New module unlocked",
      `Course: ${courseTitle}`,
      `Module: ${module?.name || moduleId}`,
      module?.module_order ? `Module order: ${module.module_order}` : null,
      "Your next module is now available.",
    ]
      .filter(Boolean)
      .join("\n"),
    payload: {
      course_id: courseId,
      module_id: moduleId,
      user_id: userId,
      course_title: courseTitle,
      module_name: module?.name || null,
    },
    target,
  };
}

async function buildCertificateIssuedContext(certificateId: string): Promise<EventContext | null> {
  if (!supabase) return null;

  const { data: certificate, error } = await supabase
    .from("certificates")
    .select("id, user_id, course_id, course_name, user_name, image_url, issue_date")
    .eq("id", certificateId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!certificate) return null;

  const target = await resolveStudentTargetByUserId(certificate.user_id);
  const courseTitle = certificate.course_name || (await fetchCourseTitle(certificate.course_id));

  return {
    eventKey: withChannelSuffix(`certificate_issued:${certificate.id}`, target.channel),
    eventType: "certificate_issued",
    text: [
      "Your certificate is ready",
      `Course: ${courseTitle}`,
      "You can now view or download it from your dashboard.",
      `Issued: ${formatDate(certificate.issue_date || null)}`,
    ]
      .filter(Boolean)
      .join("\n"),
    payload: certificate as Record<string, unknown>,
    target,
  };
}

function compactContexts(...contexts: Array<EventContext | null | undefined>): EventContext[] {
  return contexts.filter((context): context is EventContext => Boolean(context));
}

async function buildEventContexts(body: NotificationRequest): Promise<EventContext[]> {
  switch (body.type) {
    case "enrollment_request_created":
      return compactContexts(await buildEnrollmentRequestCreatedContext(body.requestId));
    case "enrollment_request_status_changed":
      return compactContexts(await buildEnrollmentRequestStatusContext(body.requestId));
    case "payment_order_created":
      return buildPaymentOrderCreatedContexts(body.orderId);
    case "payment_order_status_changed":
      return compactContexts(await buildPaymentOrderStatusContext(body.orderId));
    case "assignment_submitted":
      return compactContexts(await buildSubmissionCreatedContext(body.submissionId, body.type));
    case "quiz_submitted":
      return compactContexts(await buildSubmissionCreatedContext(body.submissionId, body.type));
    case "quiz_attempt_request_created":
      return compactContexts(await buildSubmissionCreatedContext(body.submissionId, body.type));
    case "submission_status_changed":
      return compactContexts(await buildSubmissionStatusContext(body.submissionId));
    case "quiz_attempt_request_processed":
      return compactContexts(await buildQuizAttemptRequestProcessedContext(body.submissionId));
    case "module_unlocked":
      return compactContexts(await buildModuleUnlockedContext(body.courseId, body.moduleId, body.userId));
    case "certificate_issued":
      return compactContexts(await buildCertificateIssuedContext(body.certificateId));
    default:
      return [];
  }
}

export async function POST(request: Request) {
  if (!supabase) {
    return json({ ok: false, error: "missing_supabase_env" }, 500);
  }

  if (!TELEGRAM_BOT_TOKEN) {
    return json({ ok: false, error: "missing_telegram_bot_token" }, 500);
  }

  let body: NotificationRequest;
  try {
    body = (await request.json()) as NotificationRequest;
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  const contexts = await buildEventContexts(body);
  if (contexts.length === 0) {
    return json({ ok: false, error: "event_source_not_found" }, 404);
  }

  const results: DeliveryResult[] = [];
  let sentCount = 0;

  for (const context of contexts) {
    const logState = await insertNotificationLog(
      context.eventKey,
      context.eventType,
      context.target.channel,
      context.payload
    );

    if (!logState.shouldSend) {
      results.push({
        eventKey: context.eventKey,
        eventType: context.eventType,
        channel: context.target.channel,
        status: "deduped",
        reason: logState.reason || "skipped",
        target: context.target.label,
      });
      continue;
    }

    if (context.target.chatIds.length === 0) {
      await updateNotificationLog(context.eventKey, "failed", {
        error: "telegram_chat_not_linked",
        target: context.target.label || null,
      });
      results.push({
        eventKey: context.eventKey,
        eventType: context.eventType,
        channel: context.target.channel,
        status: "failed",
        reason: "telegram_chat_not_linked",
        target: context.target.label,
      });
      continue;
    }

    try {
      const providerResponses = [];

      for (const chatId of context.target.chatIds) {
        const response = await sendTelegramMessage(chatId, context.text);
        providerResponses.push({
          chatId,
          messageId: response.result?.message_id ?? null,
        });
      }

      await updateNotificationLog(context.eventKey, "sent", { responses: providerResponses });
      sentCount += providerResponses.length;
      results.push({
        eventKey: context.eventKey,
        eventType: context.eventType,
        channel: context.target.channel,
        status: "sent",
        target: context.target.label,
        sentCount: providerResponses.length,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await updateNotificationLog(context.eventKey, "failed", {
        error: message,
      });
      results.push({
        eventKey: context.eventKey,
        eventType: context.eventType,
        channel: context.target.channel,
        status: "failed",
        reason: message,
        target: context.target.label,
      });
    }
  }

  const deliveredOrDeduped = results.some((result) => result.status === "sent" || result.status === "deduped");
  const onlyMissingStudentLinks =
    results.length > 0 &&
    results.every(
      (result) => result.status === "failed" && result.reason === "telegram_chat_not_linked"
    );

  if (!deliveredOrDeduped && !onlyMissingStudentLinks) {
    return json({ ok: false, results }, 500);
  }

  return json({
    ok: true,
    sent: sentCount,
    results,
  });
}
