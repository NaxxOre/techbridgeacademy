// AuthModal.tsx
import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

const BOT_USERNAME = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || "techbridgeacademyBot";
const VERIFY_WINDOW_MS = 15 * 60 * 1000;
const POLL_MS = 4000;

type Mode = "login" | "signup";
type TokenStatus = "idle" | "pending" | "verified" | "mismatch";

function makeToken() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map(x => x.toString(16).padStart(2, "0")).join("");
}

async function copyToClipboardHard(text: string, inputEl?: HTMLInputElement | null) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  if (inputEl) { inputEl.focus(); inputEl.select(); try { if (document.execCommand("copy")) return true; } catch {} }
  try {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta); if (ok) return true;
  } catch {}
  try {
    const onCopy = (e: ClipboardEvent) => { e.clipboardData?.setData("text/plain", text); e.preventDefault(); };
    document.addEventListener("copy", onCopy);
    const ok = document.execCommand("copy");
    document.removeEventListener("copy", onCopy);
    if (ok) return true;
  } catch {}
  return false;
}

const sb: any = supabase;

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: Mode;
}

export default function AuthModal({ isOpen, onClose, mode: initialMode }: AuthModalProps) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [username, setUsername] = useState("");
  const [tgUsername, setTgUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // username availability check
  type Availability = "idle" | "checking" | "available" | "taken";
  const [usernameStatus, setUsernameStatus] = useState<Availability>("idle");
  const usernameCheckRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // verification state
  const [token, setToken] = useState<string | null>(null);
  const [tokenUsername, setTokenUsername] = useState<string | null>(null); // username used when token was created
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [tokenStatus, setTokenStatus] = useState<TokenStatus>("idle");
  const [copied, setCopied] = useState(false);
  const pollRef = useRef<number | null>(null);
  const tokenInputRef = useRef<HTMLInputElement | null>(null);

  const { login, signup } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => setMode(initialMode), [initialMode]);

  // Close → cancel polling + delete pending token + hard reset
  useEffect(() => {
    if (!isOpen) {
      if (pollRef.current) window.clearInterval(pollRef.current);
      void (async () => {
        if (token && tokenStatus === "pending") {
          await sb.from("telegram_verifications").delete().eq("token", token);
        }
      })();
      setToken(null); setTokenUsername(null); setExpiresAt(null); setTokenStatus("idle"); setCopied(false);
      setUsername(""); setPassword(""); setTgUsername(""); setUsernameStatus("idle");
    }
    // no else branch; opening is handled by user clicks
  }, [isOpen]);

  // If user edits the username, invalidate any existing verification
  useEffect(() => {
    if (token && tokenUsername && username !== tokenUsername) {
      if (pollRef.current) window.clearInterval(pollRef.current);
      setToken(null); setTokenUsername(null); setExpiresAt(null);
      setTokenStatus("idle");
    }
  }, [username, token, tokenUsername]);

  useEffect(() => () => {
    if (pollRef.current) window.clearInterval(pollRef.current);
    if (usernameCheckRef.current) clearTimeout(usernameCheckRef.current);
  }, []);

  const deepLinkBase = useMemo(() => `tg://resolve?domain=${BOT_USERNAME}`, []);
  const deepLinkWithToken = (t: string) => `${deepLinkBase}&start=${t}`;

  const startPolling = (tok: string, until: number) => {
    if (pollRef.current) window.clearInterval(pollRef.current);
    pollRef.current = window.setInterval(async () => {
      const { data, error } = await sb
        .from("telegram_verifications")
        .select("status,email,tg_username")
        .eq("token", tok)
        .maybeSingle();

      if (!error && data) {
        if (data.status === "verified") {
          setTokenStatus("verified");
          if (pollRef.current) window.clearInterval(pollRef.current);
          toast({ title: "Telegram verified ✅" });
          return;
        }
        if (data.status === "mismatch") {
          setTokenStatus("mismatch");
          if (pollRef.current) window.clearInterval(pollRef.current);
          toast({
            title: "Credentials mismatch",
            description: "This username is linked to another Telegram account.",
            variant: "destructive",
          });
          return;
        }
      }

      if (Date.now() > until) {
        if (pollRef.current) window.clearInterval(pollRef.current);
        setTokenStatus("idle");
        setToken(null); setTokenUsername(null); setExpiresAt(null);
        toast({ title: "Verification expired", description: "Generate a new code.", variant: "destructive" });
      }
    }, POLL_MS);
  };

  const createVerification = async () => {
    if (!username.trim()) {
      toast({ title: "Missing username", description: "Enter your username first.", variant: "destructive" });
      return;
    }
    if (mode === "signup" && usernameStatus === "taken") {
      toast({ title: "Username taken", description: "Choose a different username.", variant: "destructive" });
      return;
    }
    const tok = makeToken();
    const until = Date.now() + VERIFY_WINDOW_MS;

    const { error } = await sb.from("telegram_verifications").insert({
      email: username,
      full_name: username,
      tg_username: tgUsername || null,
      token: tok,
      expires_at: new Date(until).toISOString(),
      status: "pending",
    });
    if (error) {
      console.error(error);
      toast({ title: "Failed to start verification", variant: "destructive" });
      return;
    }

    setToken(tok);
    setTokenUsername(username);
    setExpiresAt(until);
    setTokenStatus("pending");
    setCopied(false);
    startPolling(tok, until);

    // mobile deep link only
    window.location.href = deepLinkWithToken(tok);
  };

  const onCopy = async () => {
    if (!token) return;
    const ok = await copyToClipboardHard(token, tokenInputRef.current);
    setCopied(ok);
    if (!ok) {
      toast({ title: "Copy failed", description: "Tap the code field, then press Ctrl+C (or long-press → Copy).", variant: "destructive" });
    }
    setTimeout(() => setCopied(false), 1200);
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();

    // Must have a verified token for THIS username in this session
    if (!(token && tokenStatus === "verified" && tokenUsername === username)) {
      toast({ title: "Verification required", description: "Verify via Telegram before continuing.", variant: "destructive" });
      if (!token) await createVerification();
      return;
    }

    if (mode === "signup") {
      if (usernameStatus === "taken") {
        toast({ title: "Username taken", description: "Choose a different username.", variant: "destructive" });
        return;
      }
      // Defense-in-depth: quick re-check right before insert
      const { data: existing } = await sb.from("users").select("id").eq("name", username.trim()).maybeSingle();
      if (existing) {
        setUsernameStatus("taken");
        toast({ title: "Username taken", description: "Choose a different username.", variant: "destructive" });
        return;
      }
      const ok = await signup(username, password);
      if (ok) { toast({ title: "Sign up successful!", description: "Welcome!" }); onClose(); navigate("/courses"); }
      else   { toast({ title: "Sign up failed", description: "Please try again", variant: "destructive" }); }
      return;
    }

    const ok = await login(username, password);
    if (ok) { toast({ title: "Login successful!", description: "Welcome back!" }); onClose(); navigate("/courses"); }
    else   { toast({ title: "Login failed", description: "Invalid username or password", variant: "destructive" }); }
  };

  const switchMode = () => {
    setMode(mode === "login" ? "signup" : "login");
    // hard reset verification when switching modals
    if (pollRef.current) window.clearInterval(pollRef.current);
    if (token && tokenStatus === "pending") {
      sb.from("telegram_verifications").delete().eq("token", token).then(() => {});
    }
    setToken(null); setTokenUsername(null); setExpiresAt(null); setTokenStatus("idle"); setCopied(false);
    setUsernameStatus("idle");
  };

  // Debounced username availability check (signup only)
  const checkUsername = async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed || mode !== "signup") {
      setUsernameStatus("idle");
      return;
    }
    setUsernameStatus("checking");
    const { data } = await sb.from("users").select("id").eq("name", trimmed).maybeSingle();
    setUsernameStatus(data ? "taken" : "available");
  };

  const onUsernameBlur = () => {
    if (usernameCheckRef.current) clearTimeout(usernameCheckRef.current);
    usernameCheckRef.current = setTimeout(() => checkUsername(username), 300);
  };

  const onUsernameChange = (value: string) => {
    setUsername(value);
    if (mode === "signup") setUsernameStatus("idle");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-center text-2xl font-bold">
            {mode === "login" ? "Sign In" : "Sign Up"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              value={username}
              onChange={(e) => onUsernameChange(e.target.value)}
              onBlur={onUsernameBlur}
              required
              placeholder="Your username"
              className={mode === "signup" && usernameStatus === "taken" ? "border-red-500 focus-visible:ring-red-500" : ""}
            />
            {mode === "signup" && usernameStatus !== "idle" && usernameStatus !== "checking" && (
              <p className={`text-xs ${usernameStatus === "taken" ? "text-red-500" : "text-green-600"}`}>
                {usernameStatus === "taken" ? "Username is already taken." : "Username is available."}
              </p>
            )}
            {mode === "signup" && usernameStatus === "checking" && (
              <p className="text-xs text-gray-500">Checking availability…</p>
            )}
          </div>

          {mode === "signup" && (
            <div className="space-y-2">
              <Label htmlFor="tg">Telegram username (optional)</Label>
              <Input id="tg" value={tgUsername} onChange={(e) => setTgUsername(e.target.value)} placeholder="@yourhandle" />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Password"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 focus:outline-none"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Telegram verification */}
          <div className="rounded-lg border p-3 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm">
                <div className="font-medium">Telegram verification</div>
                <div className="text-muted-foreground">
                  {tokenStatus === "verified" && tokenUsername === username
                    ? "Verified ✅"
                    : token
                    ? tokenStatus === "mismatch"
                      ? "Credentials mismatch ❌"
                      : "Waiting for Telegram…"
                    : "You must verify via Telegram before continuing."}
                </div>
              </div>
              <Button
  type="button"
  onClick={createVerification}
  disabled={tokenStatus === "pending" || (mode === "signup" && usernameStatus === "taken")}
  className="bg-[#191970] hover:bg-[#2a2a7a] text-white disabled:opacity-50 disabled:cursor-not-allowed"
>
  {tokenStatus === "verified" && tokenUsername === username ? "Verified" : "Get Code"}
</Button>

            </div>

            {token && tokenStatus !== "verified" && (
              <div className="text-xs text-muted-foreground space-y-2">
                <div className="flex gap-2 items-center">
                  <Input
                    ref={tokenInputRef}
                    readOnly
                    value={token}
                    className="font-mono text-xs"
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <Button
  type="button"
  size="sm"
  onClick={onCopy}
  className="bg-[#191970] hover:bg-[#2a2a7a] text-white"
>
  {copied ? "Copied" : "Copy"}
</Button>

                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <Button
  type="button"
  size="sm"
  onClick={() => token && (window.location.href = deepLinkWithToken(token))}
  className="bg-[#191970] hover:bg-[#2a2a7a] text-white"
>
  Open Telegram & send code
</Button>

                  <span className="text-[11px] sm:ml-2">
                    Bot: <strong>@{BOT_USERNAME}</strong> (mobile deep link)
                  </span>
                </div>

                <div>
                  Expires {expiresAt ? `in ~${Math.max(0, Math.ceil((expiresAt - Date.now()) / 60000))} min` : ""}.
                </div>
              </div>
            )}
          </div>

          <Button type="submit" className="w-full bg-[#191970] hover:bg-[#2a2a7a]">
            {mode === "login" ? "Sign In" : "Create Account"}
          </Button>
        </form>

        <div className="text-center">
          <Button variant="link" onClick={switchMode} className="text-[#191970]">
            {mode === "login" ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
