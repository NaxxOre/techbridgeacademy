import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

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

  const url = new URL(request.url);
  const courseId = url.searchParams.get("courseId");
  const userId = url.searchParams.get("userId");
  const userEmail = url.searchParams.get("userEmail");

  if (!courseId || !userId || !userEmail) {
    return json({ ok: false, error: "missing_query_params" }, 400);
  }

  const { data: user, error: userError } = await supabase
    .from("users")
    .select("id, email")
    .eq("id", userId)
    .eq("email", userEmail)
    .maybeSingle();

  if (userError) {
    return json({ ok: false, error: userError.message }, 500);
  }

  if (!user) {
    return json({ ok: false, error: "forbidden" }, 403);
  }

  const [{ data: enrollment }, { data: requestRow }, { data: paymentOrder }] = await Promise.all([
    supabase
      .from("enrollments")
      .select("id")
      .eq("user_id", userId)
      .eq("course_id", courseId)
      .eq("status", "active")
      .maybeSingle(),
    supabase
      .from("enrollment_requests")
      .select("status, request_date")
      .eq("user_id", userId)
      .eq("course_id", courseId)
      .order("request_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("payment_orders")
      .select("status, submitted_at")
      .eq("student_email", userEmail)
      .eq("course_id", courseId)
      .order("submitted_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return json({
    ok: true,
    isEnrolled: !!enrollment,
    enrollmentStatus: requestRow?.status ?? null,
    paymentStatus: paymentOrder?.status ?? null,
  });
}
