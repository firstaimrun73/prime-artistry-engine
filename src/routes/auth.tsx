import { createFileRoute, useNavigate, useSearch, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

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

const glassInput =
  "rounded-xl border-border/60 bg-white/80 shadow-sm backdrop-blur-sm dark:bg-zinc-950/50";

function AuthPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/auth" });
  const { user, refreshProfile } = useAuth();

  const [mode, setMode] = useState<"signin" | "signup" | "otp">(search.mode || "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");

  // Default first page after login: Studio (pre + post login entry)
  const redirectTo = search.redirect || "/studio";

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
        if (password !== confirmPassword) {
          toast.error("Passwords do not match.");
          return;
        }
        if (displayName.trim().length < 2) {
          toast.error("Please enter your full name.");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: displayName.trim(),
              display_name: displayName.trim(),
            },
            emailRedirectTo: `${window.location.origin}/studio`,
          },
        });
        if (error) throw error;
        if (data.user && !data.session) {
          toast.success("Check your email to confirm your account, then sign in.");
          setMode("signin");
          setPassword("");
          setConfirmPassword("");
          setDisplayName("");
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

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-background px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-orange-500/10 via-transparent to-transparent"
      />
      {/* No site Header — auth is a focused page without Sign in / Get started chrome */}
      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="text-xl font-bold tracking-tight">
            Motio2edit
          </Link>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">
            {mode === "otp"
              ? "Sign in with a code"
              : mode === "signup"
                ? "Create account"
                : "Welcome back"}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {mode === "otp"
              ? "We will email you a one-time code."
              : mode === "signup"
                ? "Join Motio2edit to create photos and videos with AI."
                : "Sign in to open Studio, History, and your credits."}
          </p>
        </div>

        <div className="rounded-2xl border border-border/60 bg-card/80 p-5 shadow-lg backdrop-blur-md sm:p-6">
          {mode === "otp" ? (
            <form onSubmit={otpSent ? handleOtpVerify : handleOtpRequest} className="space-y-4">
              <div>
                <Label htmlFor="otp-email">Email</Label>
                <Input
                  id="otp-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className={glassInput}
                  autoComplete="email"
                  placeholder="you@email.com"
                />
              </div>
              {otpSent && (
                <div>
                  <Label htmlFor="otp-code">One-time code</Label>
                  <Input
                    id="otp-code"
                    inputMode="numeric"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    required
                    className={glassInput}
                    placeholder="123456"
                  />
                </div>
              )}
              <Button type="submit" className="w-full rounded-xl font-semibold" disabled={loading}>
                {loading ? "Please wait…" : otpSent ? "Verify code" : "Send code"}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleEmailAuth} className="space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className={glassInput}
                  autoComplete="email"
                  placeholder="you@email.com"
                />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <div className="relative mt-1.5">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    className="rounded-xl border-border/60 bg-white/80 pr-10 shadow-sm backdrop-blur-sm dark:bg-zinc-950/50"
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              {mode === "signup" && (
                <>
                  <div>
                    <Label htmlFor="confirm-password">Confirm password</Label>
                    <Input
                      id="confirm-password"
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      minLength={6}
                      className={glassInput}
                      autoComplete="new-password"
                    />
                    {confirmPassword.length > 0 && confirmPassword !== password && (
                      <p className="mt-1.5 text-xs text-destructive">Passwords do not match.</p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="display-name">Full name</Label>
                    <Input
                      id="display-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      required
                      minLength={2}
                      maxLength={80}
                      autoComplete="name"
                      placeholder="Your full name"
                      className={glassInput}
                    />
                  </div>
                </>
              )}
              <Button type="submit" className="w-full rounded-xl font-semibold" disabled={loading}>
                {loading ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
              </Button>
            </form>
          )}

          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" /> or <div className="h-px flex-1 bg-border" />
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleGoogle}
              disabled={loading}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#dadce0] bg-white px-4 py-2.5 text-sm font-medium text-[#3c4043] shadow-sm transition hover:shadow-md dark:border-white/15 dark:bg-white"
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

            <Button
              variant="ghost"
              className="w-full rounded-xl"
              onClick={() => {
                setMode(mode === "otp" ? "signin" : "otp");
                setOtpSent(false);
                setOtpCode("");
              }}
            >
              {mode === "otp" ? "Use email & password" : "Email me a one-time code"}
            </Button>
          </div>

          {mode !== "otp" && (
            <p className="mt-4 text-center text-sm text-muted-foreground">
              <button
                type="button"
                className="font-semibold text-foreground underline-offset-4 hover:underline"
                onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              >
                {mode === "signin" ? "Create account" : "Have an account? Sign in"}
              </button>
            </p>
          )}
        </div>

        <p className="text-center text-xs text-muted-foreground">
          <Link to="/studio" className="underline-offset-4 hover:underline">
            Back to Studio
          </Link>
        </p>
      </div>
    </div>
  );
}
