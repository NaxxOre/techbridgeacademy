import { createClient } from "@supabase/supabase-js";

type NotificationRequest =
  | { type: "enrollment_request_created"; requestId: string }
  | { type: "payment_order_created"; orderId: string }
  | { type: "assignment_submitted"; submissionId: string }
  | { type: "quiz_submitted"; submissionId: string }
  | { type: "quiz_attempt_request_created"; submissionId: string };

type EventContext = {
  eventKey: string;
  eventType: NotificationRequest["type"];
  text: string;
  payload: Record<string, unknown>;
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

function getAdminChatIds() {
  return (TELEGRAM_ADMIN_CHAT_IDS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function formatDate(value?: string | null) {
  if (!value) return "unknown";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString();
}

async function insertNotificationLog(eventKey: string, eventType: string, payload: Record<string, unknown>) {
  if (!supabase) return { shouldSend: false, reason: "missing_supabase_env" as const };

  const { error } = await supabase.from("telegram_notification_logs").insert({
    event_key: eventKey,
    event_type: eventType,
    channel: "telegram_admin",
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

async function buildEnrollmentRequestContext(requestId: string): Promise<EventContext | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("enrollment_requests")
    .select("id, course_id, course_title, user_name, user_email, status, request_date")
    .eq("id", requestId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  return {
    eventKey: `enrollment_request_created:${data.id}`,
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
  };
}

async function buildPaymentOrderContext(orderId: string): Promise<EventContext | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("payment_orders")
    .select(
      "id, course_id, course_title, course_price, student_name, student_email, student_phone, status, submitted_at, additional_data"
    )
    .eq("id", orderId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  return {
    eventKey: `payment_order_created:${data.id}`,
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
  };
}

async function buildSubmissionContext(
  submissionId: string,
  eventType: "assignment_submitted" | "quiz_submitted" | "quiz_attempt_request_created"
): Promise<EventContext | null> {
  if (!supabase) return null;

  const { data: submission, error: submissionError } = await supabase
    .from("submissions")
    .select("id, user_id, course_id, assignment_id, type, score, status, submitted_at, submission_data")
    .eq("id", submissionId)
    .maybeSingle();

  if (submissionError) throw new Error(submissionError.message);
  if (!submission) return null;

  const { data: user } = await supabase
    .from("users")
    .select("name, email")
    .eq("id", submission.user_id)
    .maybeSingle();

  const details = (submission.submission_data || {}) as Record<string, unknown>;
  let courseTitle =
    typeof details.courseName === "string" ? details.courseName : submission.course_id;

  if (courseTitle === submission.course_id) {
    const { data: course } = await supabase
      .from("courses")
      .select("title")
      .eq("id", submission.course_id)
      .maybeSingle();
    courseTitle = course?.title || submission.course_id;
  }

  let contentTitle =
    typeof details.assignmentTitle === "string" ? details.assignmentTitle : submission.assignment_id;

  if (contentTitle === submission.assignment_id) {
    const sourceTable = submission.type === "quiz" ? "quizzes" : "assignments";
    const { data: content } = await supabase
      .from(sourceTable)
      .select("title")
      .eq("id", submission.assignment_id)
      .maybeSingle();
    contentTitle = content?.title || submission.assignment_id;
  }

  const heading =
    eventType === "assignment_submitted"
      ? "New assignment submission"
      : eventType === "quiz_submitted"
        ? "New quiz submission"
        : "New quiz attempt request";

  const extraLine =
    eventType === "quiz_submitted"
      ? `Score: ${submission.score ?? "-"}`
      : eventType === "quiz_attempt_request_created"
        ? `Attempts used: ${details.currentAttempts ?? "-"}`
        : null;

  return {
    eventKey: `${eventType}:${submission.id}`,
    eventType,
    text: [
      heading,
      `Course: ${courseTitle}`,
      `${submission.type === "quiz" ? "Quiz" : "Assignment"}: ${contentTitle}`,
      `Student: ${user?.name || submission.user_id}`,
      `Email: ${user?.email || "-"}`,
      `Status: ${submission.status}`,
      extraLine,
      `Submitted: ${formatDate(submission.submitted_at)}`,
      `Submission ID: ${submission.id}`,
    ]
      .filter(Boolean)
      .join("\n"),
    payload: {
      ...submission,
      student_name: user?.name || null,
      student_email: user?.email || null,
      course_title: courseTitle,
      content_title: contentTitle,
    },
  };
}

async function buildEventContext(body: NotificationRequest) {
  switch (body.type) {
    case "enrollment_request_created":
      return buildEnrollmentRequestContext(body.requestId);
    case "payment_order_created":
      return buildPaymentOrderContext(body.orderId);
    case "assignment_submitted":
      return buildSubmissionContext(body.submissionId, body.type);
    case "quiz_submitted":
      return buildSubmissionContext(body.submissionId, body.type);
    case "quiz_attempt_request_created":
      return buildSubmissionContext(body.submissionId, body.type);
    default:
      return null;
  }
}

export async function POST(request: Request) {
  if (!supabase) {
    return json({ ok: false, error: "missing_supabase_env" }, 500);
  }

  const adminChatIds = getAdminChatIds();
  if (!TELEGRAM_BOT_TOKEN || adminChatIds.length === 0) {
    return json({ ok: false, error: "missing_telegram_env" }, 500);
  }

  let body: NotificationRequest;
  try {
    body = (await request.json()) as NotificationRequest;
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  const context = await buildEventContext(body);
  if (!context) {
    return json({ ok: false, error: "event_source_not_found" }, 404);
  }

  const logState = await insertNotificationLog(context.eventKey, context.eventType, context.payload);
  if (!logState.shouldSend) {
    return json({ ok: true, deduped: true, reason: logState.reason || "skipped" });
  }

  try {
    const providerResponses = [];

    for (const chatId of adminChatIds) {
      const response = await sendTelegramMessage(chatId, context.text);
      providerResponses.push({
        chatId,
        messageId: response.result?.message_id ?? null,
      });
    }

    await updateNotificationLog(context.eventKey, "sent", { responses: providerResponses });
    return json({ ok: true, sent: providerResponses.length });
  } catch (error) {
    await updateNotificationLog(context.eventKey, "failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "failed_to_send_telegram_message",
      },
      500
    );
  }
}
