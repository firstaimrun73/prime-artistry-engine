import { createFileRoute, useNavigate, useSearch, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Check, Eye, EyeOff, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

function parseAuthMode(raw: unknown): "signin" | "signup" | "otp" | undefined {
  if (raw === "signin" || raw === "login") return "signin";
  if (raw === "signup" || raw === "register" || raw === "sign-up") return "signup";
  if (raw === "otp") return "otp";
  return undefined;
}

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>) => ({
    mode: parseAuthMode(search.mode),
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
  }),
  component: AuthPage,
});

/** Password rules: 8+ chars, upper, lower, number, symbol */
function passwordChecks(pw: string) {
  return {
    length: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    number: /[0-9]/.test(pw),
    symbol: /[^A-Za-z0-9]/.test(pw),
  };
}

function isStrongPassword(pw: string) {
  const c = passwordChecks(pw);
  return c.length && c.upper && c.lower && c.number && c.symbol;
}

function RuleRow({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li
      className={cn(
        "flex items-center gap-2 text-[11px] transition-colors duration-200",
        ok ? "text-emerald-600" : "text-zinc-400",
      )}
    >
      <span
        className={cn(
          "flex h-4 w-4 items-center justify-center rounded-full transition-all duration-200",
          ok ? "bg-emerald-500 text-white scale-100" : "bg-zinc-200 text-zinc-400 scale-95",
        )}
      >
        {ok ? <Check className="h-2.5 w-2.5" strokeWidth={3} /> : <X className="h-2.5 w-2.5" strokeWidth={3} />}
      </span>
      {label}
    </li>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/auth" });
  const { user, refreshProfile } = useAuth();

  const [mode, setMode] = useState<"signin" | "signup" | "otp">(search.mode || "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [mounted, setMounted] = useState(false);

  const redirectTo = search.redirect || "/studio";
  const checks = useMemo(() => passwordChecks(password), [password]);
  const strong = useMemo(() => isStrongPassword(password), [password]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (user) {
      void navigate({ to: redirectTo });
    }
  }, [user, navigate, redirectTo]);

  const fail = (err: unknown) => {
    const msg = err instanceof Error ? err.message : "Authentication failed.";
    toast.error(msg);
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "signup") {
        if (!strong) {
          toast.error("Use a strong password: 8+ characters with upper, lower, number, and symbol.");
          return;
        }
        if (password !== confirmPassword) {
          toast.error("Passwords do not match.");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/studio`,
          },
        });
        if (error) throw error;
        if (data.user && !data.session) {
          toast.success("Check your email to confirm your account, then sign in.");
          setMode("signin");
          setPassword("");
          setConfirmPassword("");
          return;
        }
        toast.success("Account created!");
        await refreshProfile?.();
        void navigate({ to: redirectTo });
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        toast.success("Welcome back!");
        await refreshProfile?.();
        void navigate({ to: redirectTo });
      }
    } catch (err) {
      fail(err);
    } finally {
      setLoading(false);
    }
  };

  const handleOtpRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/studio` },
      });
      if (error) throw error;
      setOtpSent(true);
      toast.success("Code sent — check your email.");
    } catch (err) {
      fail(err);
    } finally {
      setLoading(false);
    }
  };

  const handleOtpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: otpCode.trim(),
        type: "email",
      });
      if (error) throw error;
      toast.success("Signed in!");
      await refreshProfile?.();
      void navigate({ to: redirectTo });
    } catch (err) {
      fail(err);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/studio`,
        queryParams: { access_type: "offline", prompt: "consent" },
      },
    });
    if (error) {
      toast.error("Google sign-in failed.");
      setLoading(false);
    }
  };

  const inputClass =
    "h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 shadow-sm outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-200 placeholder:text-zinc-400";

  return (
    <div
      className="light relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-4 py-10"
      style={{
        colorScheme: "light",
        background:
          "linear-gradient(165deg, #fff7ed 0%, #ffffff 38%, #eff6ff 72%, #fdf2f8 100%)",
      }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-orange-300/30 blur-3xl"
        style={{ animation: "authFloat 8s ease-in-out infinite" }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-sky-300/25 blur-3xl"
        style={{ animation: "authFloat 10s ease-in-out infinite reverse" }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute right-1/4 top-1/3 h-40 w-40 rounded-full bg-pink-300/20 blur-2xl"
        style={{ animation: "authFloat 12s ease-in-out infinite" }}
      />

      <style>{`
        @keyframes authFloat {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(12px, -18px) scale(1.05); }
        }
        @keyframes authIn {
          from { opacity: 0; transform: translateY(16px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      <div
        className={cn(
          "relative z-10 w-full max-w-md space-y-5",
          mounted ? "opacity-100" : "opacity-0",
        )}
        style={
          mounted
            ? { animation: "authIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) both" }
            : undefined
        }
      >
        <div className="text-center">
          <Link
            to="/"
            className="inline-block bg-gradient-to-r from-orange-500 via-rose-500 to-sky-500 bg-clip-text text-xl font-bold tracking-tight text-transparent"
          >
            Motio2edit
          </Link>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-900">
            {mode === "otp"
              ? "Sign in with a code"
              : mode === "signup"
                ? "Create account"
                : "Welcome back"}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-500">
            {mode === "otp"
              ? "We will email you a one-time code."
              : mode === "signup"
                ? "Join Motio2edit to create photos and videos with AI."
                : "Sign in to open Studio, History, and your credits."}
          </p>
          {mode === "signup" && (
            <ul
              data-auth-features="1"
              className="mt-4 flex flex-wrap justify-center gap-2 text-[11px] font-medium text-zinc-600"
            >
              <li className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 text-orange-700">
                Instant Photoshopper
              </li>
              <li className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1">
                AI Image Studio
              </li>
              <li className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1">
                AI Video Studio
              </li>
              <li className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-violet-700">
                3D Studio
              </li>
            </ul>
          )}
        </div>

        <div className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-[0_20px_50px_-20px_rgba(249,115,22,0.35)] backdrop-blur-xl sm:p-6">
          {mode === "otp" ? (
            <form onSubmit={otpSent ? handleOtpVerify : handleOtpRequest} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="otp-email" className="text-zinc-700">
                  Email
                </Label>
                <Input
                  id="otp-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className={inputClass}
                  autoComplete="email"
                  placeholder="you@email.com"
                />
              </div>
              {otpSent && (
                <div className="space-y-1.5">
                  <Label htmlFor="otp-code" className="text-zinc-700">
                    One-time code
                  </Label>
                  <Input
                    id="otp-code"
                    inputMode="numeric"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    required
                    className={inputClass}
                    placeholder="123456"
                  />
                </div>
              )}
              <Button
                type="submit"
                disabled={loading}
                className="h-11 w-full rounded-full bg-gradient-to-r from-orange-500 to-rose-500 text-sm font-semibold text-white shadow-md shadow-orange-500/25 transition hover:from-orange-600 hover:to-rose-600 active:scale-[0.98]"
              >
                {loading ? "Please wait…" : otpSent ? "Verify code" : "Send code"}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleEmailAuth} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-zinc-700">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className={inputClass}
                  autoComplete="email"
                  placeholder="you@email.com"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-zinc-700">
                  Password
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={mode === "signup" ? 8 : 6}
                    className={cn(inputClass, "pr-10")}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    placeholder={mode === "signup" ? "Create a strong password" : "••••••••"}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-zinc-400 hover:text-zinc-700"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {mode === "signup" && (
                  <ul className="mt-2 space-y-1 rounded-xl bg-zinc-50 px-3 py-2.5">
                    <RuleRow ok={checks.length} label="At least 8 characters" />
                    <RuleRow ok={checks.upper} label="One capital letter (A–Z)" />
                    <RuleRow ok={checks.lower} label="One lowercase letter (a–z)" />
                    <RuleRow ok={checks.number} label="One number (0–9)" />
                    <RuleRow ok={checks.symbol} label="One symbol (!@#$…)" />
                  </ul>
                )}
              </div>

              {mode === "signup" && (
                <div className="space-y-1.5">
                  <Label htmlFor="confirm-password" className="text-zinc-700">
                    Confirm password
                  </Label>
                  <Input
                    id="confirm-password"
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    className={inputClass}
                    autoComplete="new-password"
                    placeholder="Repeat password"
                  />
                  {confirmPassword.length > 0 && confirmPassword !== password && (
                    <p className="text-xs text-rose-500">Passwords do not match.</p>
                  )}
                </div>
              )}

              <Button
                type="submit"
                disabled={loading || (mode === "signup" && !strong)}
                className="h-11 w-full rounded-full bg-gradient-to-r from-orange-500 to-rose-500 text-sm font-semibold text-white shadow-md shadow-orange-500/25 transition hover:from-orange-600 hover:to-rose-600 active:scale-[0.98] disabled:opacity-50"
              >
                {loading ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
              </Button>
            </form>
          )}

          <div className="my-5 flex items-center gap-3 text-xs text-zinc-400">
            <div className="h-px flex-1 bg-zinc-200" /> or <div className="h-px flex-1 bg-zinc-200" />
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleGoogle}
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-3 rounded-full border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:shadow-md active:scale-[0.98] disabled:opacity-60"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M16.51 8H8.98v3h4.3c-.18 1-.74 1.48-1.6 2.04v2.01h2.6a7.8 7.8 0 0 0 2.38-5.88c0-.57-.05-.66-.15-1.18z"
                />
                <path
                  fill="#34A853"
                  d="M8.98 17c2.16 0 3.97-.72 5.3-1.94l-2.6-2a4.8 4.8 0 0 1-7.18-2.54H1.83v2.07A8 8 0 0 0 8.98 17z"
                />
                <path
                  fill="#FBBC05"
                  d="M4.5 10.52a4.8 4.8 0 0 1 0-3.04V5.41H1.83a8 8 0 0 0 0 7.18l2.67-2.07z"
                />
                <path
                  fill="#EA4335"
                  d="M8.98 4.18c1.17 0 2.23.4 3.06 1.2l2.3-2.3A8 8 0 0 0 1.83 5.4L4.5 7.49a4.77 4.77 0 0 1 4.48-3.31z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              className="w-full rounded-full py-2.5 text-sm font-medium text-zinc-500 transition hover:bg-zinc-50 hover:text-zinc-800"
              onClick={() => {
                setMode(mode === "otp" ? "signin" : "otp");
                setOtpSent(false);
                setOtpCode("");
              }}
            >
              {mode === "otp" ? "Use email & password" : "Email me a one-time code"}
            </button>
          </div>

          {mode !== "otp" && (
            <p className="mt-4 text-center text-sm text-zinc-500">
              <button
                type="button"
                className="font-semibold text-orange-600 underline-offset-4 transition hover:text-orange-700 hover:underline"
                onClick={() => {
                  setMode(mode === "signin" ? "signup" : "signin");
                  setPassword("");
                  setConfirmPassword("");
                }}
              >
                {mode === "signin" ? "Create account" : "Have an account? Sign in"}
              </button>
            </p>
          )}
        </div>

        <p className="text-center text-xs text-zinc-400">
          <Link to="/studio" className="underline-offset-4 transition hover:text-zinc-600 hover:underline">
            Back to Studio
          </Link>
        </p>
      </div>
    </div>
  );
}
