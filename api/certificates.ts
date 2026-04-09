import { createClient } from "@supabase/supabase-js";

type CertificateRow = {
  id: string;
  user_id: string;
  course_id: string;
  course_name: string;
  user_name: string | null;
  issue_date: string;
  image_path: string | null;
  image_url: string | null;
  issued_by: string | null;
};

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

async function verifyUser(userId: string, userEmail: string, role?: "admin") {
  if (!supabase) throw new Error("missing_supabase_env");

  const query = supabase.from("users").select("id, email, role").eq("id", userId).eq("email", userEmail);
  const { data, error } = role ? await query.eq("role", role).maybeSingle() : await query.maybeSingle();

  if (error) throw new Error(error.message);
  return data;
}

async function withSignedUrl(row: CertificateRow) {
  if (!supabase || !row.image_path) {
    return { ...row, signed_url: null };
  }

  const { data, error } = await supabase.storage.from("certificates").createSignedUrl(row.image_path, 60 * 60 * 24);
  if (error) {
    return { ...row, signed_url: null };
  }

  return {
    ...row,
    signed_url: data?.signedUrl || null,
  };
}

export async function GET(request: Request) {
  if (!supabase) {
    return json({ ok: false, error: "missing_supabase_env" }, 500);
  }

  const url = new URL(request.url);
  const scope = url.searchParams.get("scope");
  const userId = url.searchParams.get("userId");
  const userEmail = url.searchParams.get("userEmail");

  if (!scope || !userId || !userEmail) {
    return json({ ok: false, error: "missing_query_params" }, 400);
  }

  try {
    if (scope === "admin") {
      const admin = await verifyUser(userId, userEmail, "admin");
      if (!admin) {
        return json({ ok: false, error: "forbidden" }, 403);
      }
    } else {
      const user = await verifyUser(userId, userEmail);
      if (!user) {
        return json({ ok: false, error: "forbidden" }, 403);
      }
    }

    let query = supabase
      .from("certificates")
      .select("id, user_id, course_id, course_name, user_name, issue_date, image_path, image_url, issued_by")
      .order("issue_date", { ascending: false });

    if (scope !== "admin") {
      query = query.eq("user_id", userId);
    }

    const { data, error } = await query;
    if (error) {
      return json({ ok: false, error: error.message }, 500);
    }

    const certificates = await Promise.all(((data || []) as CertificateRow[]).map(withSignedUrl));
    return json({ ok: true, certificates });
  } catch (error) {
    return json(
      { ok: false, error: error instanceof Error ? error.message : "failed_to_load_certificates" },
      500
    );
  }
}

export async function POST(request: Request) {
  if (!supabase) {
    return json({ ok: false, error: "missing_supabase_env" }, 500);
  }

  try {
    const formData = await request.formData();
    const actorId = String(formData.get("actorId") || "");
    const actorEmail = String(formData.get("actorEmail") || "");
    const targetUserId = String(formData.get("targetUserId") || "");
    const targetUserName = String(formData.get("targetUserName") || "");
    const courseId = String(formData.get("courseId") || "");
    const courseName = String(formData.get("courseName") || "");
    const file = formData.get("file");

    if (!actorId || !actorEmail || !targetUserId || !courseId || !courseName || !(file instanceof File)) {
      return json({ ok: false, error: "missing_form_fields" }, 400);
    }

    const admin = await verifyUser(actorId, actorEmail, "admin");
    if (!admin) {
      return json({ ok: false, error: "forbidden" }, 403);
    }

    const fileExtension = file.name.split(".").pop() || "png";

    const { data: existingCertificate, error: existingError } = await supabase
      .from("certificates")
      .select("id, image_path")
      .eq("user_id", targetUserId)
      .eq("course_id", courseId)
      .maybeSingle();

    if (existingError) {
      return json({ ok: false, error: existingError.message }, 500);
    }

    const path = `${targetUserId}/${courseId}/certificate.${fileExtension}`;

    if (existingCertificate?.image_path && existingCertificate.image_path !== path) {
      await supabase.storage.from("certificates").remove([existingCertificate.image_path]).catch(() => undefined);
    }

    const { error: uploadError } = await supabase.storage.from("certificates").upload(path, file, {
      upsert: true,
      contentType: file.type || "image/png",
      cacheControl: "3600",
    });

    if (uploadError) {
      return json({ ok: false, error: uploadError.message }, 500);
    }

    const now = new Date().toISOString();
    const payload = {
      user_id: targetUserId,
      course_id: courseId,
      course_name: courseName,
      user_name: targetUserName || null,
      image_path: path,
      image_url: null,
      issued_by: actorId,
      issue_date: now,
    };

    const certificateQuery = existingCertificate?.id
      ? supabase
          .from("certificates")
          .update(payload)
          .eq("id", existingCertificate.id)
          .select("id, user_id, course_id, course_name, user_name, issue_date, image_path, image_url, issued_by")
          .single()
      : supabase
          .from("certificates")
          .insert(payload)
          .select("id, user_id, course_id, course_name, user_name, issue_date, image_path, image_url, issued_by")
          .single();

    const { data: certificate, error: certificateError } = await certificateQuery;
    if (certificateError || !certificate) {
      return json({ ok: false, error: certificateError?.message || "failed_to_save_certificate" }, 500);
    }

    return json({
      ok: true,
      certificate: await withSignedUrl(certificate as CertificateRow),
    });
  } catch (error) {
    return json(
      { ok: false, error: error instanceof Error ? error.message : "failed_to_issue_certificate" },
      500
    );
  }
}
