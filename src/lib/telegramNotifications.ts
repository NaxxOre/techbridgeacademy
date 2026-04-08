export type AdminTelegramNotification =
  | { type: "enrollment_request_created"; requestId: string }
  | { type: "payment_order_created"; orderId: string }
  | { type: "assignment_submitted"; submissionId: string }
  | { type: "quiz_submitted"; submissionId: string }
  | { type: "quiz_attempt_request_created"; submissionId: string };

export async function notifyAdminTelegram(payload: AdminTelegramNotification) {
  try {
    const response = await fetch("/api/telegram-notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const details = await response.text().catch(() => "");
      console.warn("Telegram admin notification failed:", details || response.statusText);
    }
  } catch (error) {
    console.warn("Telegram admin notification error:", error);
  }
}
