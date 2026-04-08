import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const CRON_SECRET = process.env.CRON_SECRET;

const supabase =
  SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

function json(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status });
}

export async function GET(request: Request) {
  if (!supabase) {
    return json({ ok: false, error: "missing_supabase_env" }, 500);
  }

  if (CRON_SECRET) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${CRON_SECRET}`) {
      return json({ ok: false, error: "unauthorized" }, 401);
    }
  }

  const cutoffDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  const cutoffIso = cutoffDate.toISOString();

  const { data: rows, error: selectError } = await supabase
    .from("telegram_notification_logs")
    .select("id")
    .lt("created_at", cutoffIso);

  if (selectError) {
    return json({ ok: false, error: selectError.message }, 500);
  }

  const logIds = (rows || []).map((row) => row.id);
  if (logIds.length > 0) {
    const { error: deleteError } = await supabase.from("telegram_notification_logs").delete().in("id", logIds);
    if (deleteError) {
      return json({ ok: false, error: deleteError.message }, 500);
    }
  }

  let deletedVerificationRows = 0;
  const { data: verificationRows, error: verificationSelectError } = await supabase
    .from("telegram_verifications")
    .select("id")
    .in("status", ["pending", "mismatch", "expired"])
    .lt("created_at", cutoffIso);

  if (verificationSelectError && verificationSelectError.code !== "42P01") {
    return json({ ok: false, error: verificationSelectError.message }, 500);
  }

  const verificationIds = (verificationRows || []).map((row) => row.id);
  if (verificationIds.length > 0) {
    const { error: deleteVerificationError } = await supabase
      .from("telegram_verifications")
      .delete()
      .in("id", verificationIds);

    if (deleteVerificationError) {
      return json({ ok: false, error: deleteVerificationError.message }, 500);
    }

    deletedVerificationRows = verificationIds.length;
  }

  return json({
    ok: true,
    deleted_logs: logIds.length,
    deleted_verifications: deletedVerificationRows,
    cutoff: cutoffIso,
  });
}
