// functions/src/index.js
const functions = require("firebase-functions");
const nodemailer = require("nodemailer");
const { createClient } = require("@supabase/supabase-js");
const nodeCrypto = require("crypto");

// ---- Config (Firebase env first, then process.env as fallback)
const cfg = functions.config() || {};
const SUPABASE_URL =
  (cfg.supabase && cfg.supabase.url) || process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY =
  (cfg.supabase && cfg.supabase.service_role_key) ||
  process.env.SUPABASE_SERVICE_ROLE_KEY;

const GMAIL_USER = (cfg.gmail && cfg.gmail.user) || process.env.GMAIL_USER;
const GMAIL_APP_PASSWORD =
  (cfg.gmail && cfg.gmail.app_password) || process.env.GMAIL_APP_PASSWORD;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error("Missing Supabase env. Set supabase.url and supabase.service_role_key.");
}
if (!GMAIL_USER || !GMAIL_APP_PASSWORD) {
  console.error("Missing Gmail env. Set gmail.user and gmail.app_password.");
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

// ---- helpers
function sixDigits() {
  if (nodeCrypto.randomInt) {
    return String(100000 + nodeCrypto.randomInt(900000));
  }
  // Fallback
  return String(Math.floor(100000 + Math.random() * 900000));
}
function sha256Hex(s) {
  return nodeCrypto.createHash("sha256").update(s).digest("hex");
}
function corsify(res) {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Headers", "content-type, authorization");
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
}

// ---- mailer
const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
});

// ====================================================================
// POST /sendOtp  { email, purpose? = "signup" }
// ====================================================================
exports.sendOtp = functions.https.onRequest(async (req, res) => {
  corsify(res);
  if (req.method === "OPTIONS") return res.status(200).send("ok");
  if (req.method !== "POST") return res.status(405).json({ error: "method_not_allowed" });

  try {
    const { email, purpose = "signup" } = req.body || {};
    if (!email) return res.status(400).json({ error: "email_required" });

    const code = sixDigits();
    const codeHash = sha256Hex(code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 min

    // Remove any active (unused) OTPs for same (email, purpose)
    await supabase
      .from("email_otps")
      .delete()
      .eq("email", email)
      .eq("purpose", purpose)
      .is("used_at", null);

    const { error: insErr } = await supabase.from("email_otps").insert({
      email,
      purpose,
      code_hash: codeHash,
      expires_at: expiresAt,
    });
    if (insErr) {
      console.error("supabase insert error:", insErr);
      return res.status(500).json({ error: "db_insert_failed" });
    }

    await transporter.sendMail({
      from: GMAIL_USER,
      to: email,
      subject: "Your verification code",
      text: `Your verification code is: ${code}\nThis code expires in 10 minutes.`,
    });

    return res.json({ ok: true });
  } catch (e) {
    console.error("sendOtp error:", e);
    return res.status(500).json({ error: "failed_to_send_otp" });
  }
});

// ====================================================================
// POST /verifyOtp  { email, purpose? = "signup", code }
// ====================================================================
exports.verifyOtp = functions.https.onRequest(async (req, res) => {
  corsify(res);
  if (req.method === "OPTIONS") return res.status(200).send("ok");
  if (req.method !== "POST") return res.status(405).json({ error: "method_not_allowed" });

  try {
    const { email, purpose = "signup", code } = req.body || {};
    if (!email || !code) return res.status(400).json({ error: "email_and_code_required" });

    // Get latest unused OTP for this email/purpose
    const { data, error: selErr } = await supabase
      .from("email_otps")
      .select("id, code_hash, expires_at")
      .eq("email", email)
      .eq("purpose", purpose)
      .is("used_at", null)
      .order("expires_at", { ascending: false })
      .limit(1);

    if (selErr) {
      console.error("select error:", selErr);
      return res.status(500).json({ error: "db_select_failed" });
    }
    const row = (data && data[0]) || null;
    if (!row) return res.status(400).json({ ok: false, reason: "no_active_code" });

    // Expiry check
    if (new Date(row.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ ok: false, reason: "expired" });
    }

    // Hash compare
    const codeHash = sha256Hex(code);
    if (codeHash !== row.code_hash) {
      return res.status(400).json({ ok: false, reason: "invalid_code" });
    }

    // Mark used
    const { error: updErr } = await supabase
      .from("email_otps")
      .update({ used_at: new Date().toISOString() })
      .eq("id", row.id);

    if (updErr) {
      console.error("update error:", updErr);
      return res.status(500).json({ error: "db_update_failed" });
    }

    return res.json({ ok: true });
  } catch (e) {
    console.error("verifyOtp error:", e);
    return res.status(500).json({ error: "failed_to_verify_otp" });
  }
});
