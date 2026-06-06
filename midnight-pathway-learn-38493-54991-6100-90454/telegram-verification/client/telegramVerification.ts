export type TelegramVerificationStatus = "pending" | "verified" | "mismatch" | "expired";

export type TelegramVerificationRow = {
  id: string;
  email: string;
  full_name: string | null;
  tg_username: string | null;
  token: string;
  status: TelegramVerificationStatus;
  chat_id: string | null;
  verified_at: string | null;
  expires_at: string;
  created_at: string;
};

type SupabaseClientLike = {
  from: (table: string) => any;
};

export function makeTelegramToken(byteLength = 16) {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
}

export function buildTelegramDeepLink(botUsername: string, token: string) {
  const username = botUsername.replace(/^@/, "");
  return `tg://resolve?domain=${username}&start=${token}`;
}

export function buildTelegramWebLink(botUsername: string) {
  const username = botUsername.replace(/^@/, "");
  return `https://t.me/${username}`;
}

export async function createTelegramVerification(
  supabase: SupabaseClientLike,
  params: {
    email: string;
    fullName?: string | null;
    tgUsername?: string | null;
    ttlMinutes?: number;
  }
) {
  const token = makeTelegramToken();
  const ttlMinutes = params.ttlMinutes ?? 15;
  const expiresAtMs = Date.now() + ttlMinutes * 60 * 1000;
  const expiresAtIso = new Date(expiresAtMs).toISOString();

  const { error } = await supabase.from("telegram_verifications").insert({
    email: params.email,
    full_name: params.fullName || null,
    tg_username: params.tgUsername || null,
    token,
    expires_at: expiresAtIso,
    status: "pending",
  });

  if (error) {
    throw new Error(error.message || "Failed to create verification");
  }

  return { token, expiresAtMs };
}

export async function fetchTelegramVerificationRow(
  supabase: SupabaseClientLike,
  token: string
): Promise<TelegramVerificationRow | null> {
  const { data, error } = await supabase
    .from("telegram_verifications")
    .select("id, email, full_name, tg_username, token, status, chat_id, verified_at, expires_at, created_at")
    .eq("token", token)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || "Failed to load verification");
  }

  return data || null;
}

export function startTelegramVerificationPolling(params: {
  supabase: SupabaseClientLike;
  token: string;
  intervalMs?: number;
  onUpdate: (status: TelegramVerificationStatus, row: TelegramVerificationRow | null) => void;
}) {
  const intervalMs = params.intervalMs ?? 4000;
  let active = true;

  const tick = async () => {
    if (!active) return;
    const row = await fetchTelegramVerificationRow(params.supabase, params.token);

    if (!row) {
      params.onUpdate("expired", null);
      active = false;
      return;
    }

    if (row.status === "verified" || row.status === "mismatch") {
      params.onUpdate(row.status, row);
      active = false;
      return;
    }

    const expiresAtMs = new Date(row.expires_at).getTime();
    if (!Number.isNaN(expiresAtMs) && Date.now() > expiresAtMs) {
      params.onUpdate("expired", row);
      active = false;
      return;
    }

    params.onUpdate(row.status, row);
  };

  void tick();
  const timer = setInterval(tick, intervalMs);

  return () => {
    active = false;
    clearInterval(timer);
  };
}
