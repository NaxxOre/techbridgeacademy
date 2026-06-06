export type TelegramNotification =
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

export async function notifyAdminTelegram(payload: TelegramNotification) {
  try {
    const response = await fetch("/api/telegram-notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const details = await response.text().catch(() => "");
      console.warn("Telegram notification failed:", details || response.statusText);
    }
  } catch (error) {
    console.warn("Telegram notification error:", error);
  }
}
