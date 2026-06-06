import { createClient } from "@supabase/supabase-js";

type TelegramUser = {
  id: number;
  username?: string;
  first_name?: string;
  last_name?: string;
};

type TelegramMessage = {
  chat?: { id: number };
  from?: TelegramUser;
  text?: string;
};

type TelegramUpdate = {
  message?: TelegramMessage;
  edited_message?: TelegramMessage;
};

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET;

const supabase =
  SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

function json(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status });
}

function normalizeUsername(value?: string | null) {
  const normalized = value?.trim().replace(/^@/, "").toLowerCase();
  return normalized || null;
}

function getDisplayName(user?: TelegramUser) {
  const value = [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim();
  return value || null;
}

function extractVerificationToken(text?: string | null) {
  if (!text) return null;
  const trimmed = text.trim();
  const startMatch = trimmed.match(/^\/start(?:@\w+)?(?:\s+(.+))?$/i);
  if (startMatch?.[1]?.trim()) {
    return startMatch[1].trim();
  }

  // Allow users to paste the raw verification code directly into chat.
  if (/^[a-f0-9]{16,128}$/i.test(trimmed)) {
    return trimmed;
  }

  return null;
}

async function sendTelegramMessage(chatId: number | string, text: string): Promise<number | undefined> {
  if (!TELEGRAM_BOT_TOKEN) {
    throw new Error("missing_telegram_bot_token");
  }

  const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(body || `telegram_send_failed:${response.status}`);
  }

  const data = await response.json().catch(() => null);
  return data?.result?.message_id;
}

async function deleteTelegramMessage(chatId: number | string, messageId: number) {
  if (!TELEGRAM_BOT_TOKEN) return;
  await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/deleteMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, message_id: messageId }),
  });
}

export async function POST(request: Request) {
  if (!supabase) {
    return json({ ok: false, error: "missing_supabase_env" }, 500);
  }

  if (!TELEGRAM_BOT_TOKEN) {
    return json({ ok: false, error: "missing_telegram_bot_token" }, 500);
  }

  if (TELEGRAM_WEBHOOK_SECRET) {
    const secretHeader = request.headers.get("x-telegram-bot-api-secret-token");
    if (secretHeader !== TELEGRAM_WEBHOOK_SECRET) {
      return json({ ok: false, error: "unauthorized" }, 401);
    }
  }

  const update = (await request.json().catch(() => null)) as TelegramUpdate | null;
  const message = update?.message || update?.edited_message;
  const chatId = message?.chat?.id;

  if (!chatId) {
    return json({ ok: true, ignored: true, reason: "missing_chat" });
  }

  const token = extractVerificationToken(message?.text);
  if (!token) {
    await sendTelegramMessage(
      chatId,
      "Send /start from the website button or paste your verification code here so I can link your Telegram account."
    );
    return json({ ok: true, ignored: true, reason: "missing_start_token" });
  }

  const { data: verification, error: verificationError } = await supabase
    .from("telegram_verifications")
    .select("id, email, full_name, tg_username, status, chat_id, expires_at")
    .eq("token", token)
    .maybeSingle();

  if (verificationError) {
    return json({ ok: false, error: verificationError.message }, 500);
  }

  if (!verification) {
    await sendTelegramMessage(chatId, "This verification code is invalid or has already been removed. Please request a new code from the website.");
    return json({ ok: true, matched: false });
  }

  if (verification.expires_at && new Date(verification.expires_at).getTime() < Date.now()) {
    await supabase.from("telegram_verifications").update({ status: "expired" }).eq("id", verification.id);
    await sendTelegramMessage(chatId, "This verification code has expired. Please request a new one from the website.");
    return json({ ok: true, expired: true });
  }

  const tgUserId = message?.from?.id;
  const incomingUsername = normalizeUsername(message?.from?.username);
  const expectedUsername = normalizeUsername(verification.tg_username);

  if (
    expectedUsername &&
    (!incomingUsername || incomingUsername !== expectedUsername)
  ) {
    await supabase
      .from("telegram_verifications")
      .update({ status: "mismatch" })
      .eq("id", verification.id);

    await sendTelegramMessage(
      chatId,
      "This Telegram account does not match the username entered on the website. Please use the correct account or request a new code."
    );
    return json({ ok: true, mismatch: true });
  }

  // Send immediate "Verifying..." message for UX
  let verifyingMsgId: number | undefined;
  try {
    verifyingMsgId = await sendTelegramMessage(chatId, "Verifying...");
  } catch {
    // Ignore if immediate message fails
  }

  // ========== ENFORCEMENT: One Telegram account per user ==========
  // Order: fastest / smallest tables first to keep webhook fast

  // 1. PRIMARY: telegram_verified_emails (only verified records, small, indexed)
  if (tgUserId) {
    const { data: existingByTgUserId } = await supabase
      .from("telegram_verified_emails")
      .select("email")
      .eq("tg_user_id", String(tgUserId))
      .neq("email", verification.email)
      .maybeSingle();

    if (existingByTgUserId) {
      if (verifyingMsgId) await deleteTelegramMessage(chatId, verifyingMsgId);
      await supabase
        .from("telegram_verifications")
        .update({ status: "mismatch" })
        .eq("id", verification.id);

      await sendTelegramMessage(
        chatId,
        "This Telegram account is already linked to another user. One Telegram account can only be used for one user."
      );
      return json({ ok: true, mismatch: true, reason: "telegram_already_taken" });
    }
  }

  if (incomingUsername) {
    const { data: existingByTgName } = await supabase
      .from("telegram_verified_emails")
      .select("email")
      .eq("tg_username", incomingUsername)
      .neq("email", verification.email)
      .maybeSingle();

    if (existingByTgName) {
      if (verifyingMsgId) await deleteTelegramMessage(chatId, verifyingMsgId);
      await supabase
        .from("telegram_verifications")
        .update({ status: "mismatch" })
        .eq("id", verification.id);

      await sendTelegramMessage(
        chatId,
        "This Telegram account is already linked to another user. One Telegram account can only be used for one user."
      );
      return json({ ok: true, mismatch: true, reason: "telegram_already_taken" });
    }

    // 2. SECONDARY: users table (indexed lookup)
    const { data: otherUser } = await supabase
      .from("users")
      .select("id, name")
      .eq("tg_username", incomingUsername)
      .neq("name", verification.email)
      .maybeSingle();

    if (otherUser) {
      if (verifyingMsgId) await deleteTelegramMessage(chatId, verifyingMsgId);
      await supabase
        .from("telegram_verifications")
        .update({ status: "mismatch" })
        .eq("id", verification.id);

      await sendTelegramMessage(
        chatId,
        "This Telegram account is already linked to another user. One Telegram account can only be used for one user."
      );
      return json({ ok: true, mismatch: true, reason: "telegram_already_taken" });
    }
  }

  // 3. TERTIARY: check users table for stored tg_username on THIS user
  const { data: userRecord } = await supabase
    .from("users")
    .select("id, tg_username")
    .eq("name", verification.email)
    .maybeSingle();

  const storedTg = normalizeUsername(userRecord?.tg_username);
  if (storedTg && (!incomingUsername || incomingUsername !== storedTg)) {
    if (verifyingMsgId) await deleteTelegramMessage(chatId, verifyingMsgId);
    await supabase
      .from("telegram_verifications")
      .update({ status: "mismatch" })
      .eq("id", verification.id);

    await sendTelegramMessage(
      chatId,
      "This username is already linked to another Telegram account. Please use that account or contact support."
    );
    return json({ ok: true, mismatch: true, reason: "username_already_linked" });
  }

  // 4. QUATERNARY: fallback check telegram_verifications (largest table)
  const { data: existingByChat } = await supabase
    .from("telegram_verifications")
    .select("id, email")
    .eq("status", "verified")
    .eq("chat_id", String(chatId))
    .neq("email", verification.email)
    .order("verified_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingByChat) {
    if (verifyingMsgId) await deleteTelegramMessage(chatId, verifyingMsgId);
    await supabase
      .from("telegram_verifications")
      .update({ status: "mismatch" })
      .eq("id", verification.id);

    await sendTelegramMessage(
      chatId,
      "This Telegram account is already linked to another user. One Telegram account can only be used for one user."
    );
    return json({ ok: true, mismatch: true, reason: "telegram_already_taken" });
  }

  // Prevent same username from being verified with a different Telegram account
  const { data: existingVerified, error: existingVerifiedError } = await supabase
    .from("telegram_verifications")
    .select("id, chat_id")
    .eq("email", verification.email)
    .eq("status", "verified")
    .not("chat_id", "is", null)
    .order("verified_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingVerifiedError && existingVerifiedError.code !== "PGRST116") {
    if (verifyingMsgId) await deleteTelegramMessage(chatId, verifyingMsgId);
    return json({ ok: false, error: existingVerifiedError.message }, 500);
  }

  if (existingVerified?.chat_id && String(existingVerified.chat_id) !== String(chatId)) {
    if (verifyingMsgId) await deleteTelegramMessage(chatId, verifyingMsgId);
    await supabase
      .from("telegram_verifications")
      .update({ status: "mismatch" })
      .eq("id", verification.id);

    await sendTelegramMessage(
      chatId,
      "This email is already linked to a different Telegram account. Please contact admin if you need to move it."
    );
    return json({ ok: true, mismatch: true, reason: "email_already_linked" });
  }

  // ========== SUCCESS: mark verified ==========
  const verifiedAt = new Date().toISOString();
  const { error: updateError } = await supabase
    .from("telegram_verifications")
    .update({
      status: "verified",
      chat_id: chatId,
      tg_username: incomingUsername || verification.tg_username || null,
      full_name: verification.full_name || getDisplayName(message?.from),
      verified_at: verifiedAt,
    })
    .eq("id", verification.id);

  if (updateError) {
    if (verifyingMsgId) await deleteTelegramMessage(chatId, verifyingMsgId);
    return json({ ok: false, error: updateError.message }, 500);
  }

  // Record in telegram_verified_emails (authoritative registry)
  const displayName = verification.full_name || getDisplayName(message?.from);
  const { error: upsertError } = await supabase
    .from("telegram_verified_emails")
    .upsert({
      email: verification.email,
      tg_user_id: tgUserId ? String(tgUserId) : String(chatId),
      tg_username: incomingUsername || verification.tg_username || null,
      full_name: displayName,
      verified_at: verifiedAt,
    }, { onConflict: "email" });

  if (upsertError) {
    console.error("upsert telegram_verified_emails error:", upsertError);
  }

  // Store the verified Telegram username in the users table for future enforcement
  if (incomingUsername) {
    await supabase
      .from("users")
      .update({ tg_username: incomingUsername })
      .eq("name", verification.email);
  }

  if (verifyingMsgId) await deleteTelegramMessage(chatId, verifyingMsgId);
  await sendTelegramMessage(
    chatId,
    `Verification complete for ${verification.email}. You can go back to the website and continue.`
  );

  return json({
    ok: true,
    verified: true,
    email: verification.email,
    verified_at: verifiedAt,
  });
}
