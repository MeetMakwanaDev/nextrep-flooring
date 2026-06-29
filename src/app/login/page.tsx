"use client";

import AuthStateScreen from "@/components/auth-state-screen";
import { LoginPageView } from "@/components/login-page-ui";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import type { FeedbackTone } from "@/components/feedback-state";
import { DEFAULT_PORTAL_START_PAGE, normalizePortalStartPage } from "@/lib/portal-routes";
import { supabase } from "@/lib/supabase";

const allowSelfSignup = process.env.NEXT_PUBLIC_ALLOW_SELF_SIGNUP === "true";
const sessionCheckFallbackMs = 3500;
const sessionRedirectFallbackMs = 1200;
const rememberedEmailStorageKey = "next-step-portal-login-email";
const rememberEmailPreferenceStorageKey = "next-step-portal-remember-email";

type PasswordSetupMode = "setup" | "recovery" | null;

function getPasswordSetupModeFromLocation(): PasswordSetupMode {
  if (typeof window === "undefined") return null;

  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const mode = query.get("mode");
  const type = hash.get("type") || query.get("type");

  if (mode === "setup" || type === "invite") return "setup";
  if (type === "recovery") return "recovery";
  return null;
}

function clearPasswordSetupUrl() {
  if (typeof window === "undefined") return;
  window.history.replaceState({}, document.title, window.location.pathname);
}

function getLoginFailureMessage(errorMessage: string) {
  const normalized = errorMessage.toLowerCase();
  if (normalized.includes("invalid login credentials")) {
    return "Email or password is incorrect. Check the account email and password, then try again.";
  }
  if (normalized.includes("email not confirmed")) {
    return "This account still needs email confirmation before signing in.";
  }
  return errorMessage || "Sign in failed. Check the account email and password, then try again.";
}

export default function LoginPage() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [isSignup, setIsSignup] = useState(false);
  const [passwordSetupMode, setPasswordSetupMode] = useState<PasswordSetupMode>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [rememberEmail, setRememberEmail] = useState(true);
  const rememberEmailRef = useRef(true);
  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState<FeedbackTone>("neutral");
  const [loading, setLoading] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  const locationPasswordSetupMode =
    typeof window === "undefined" ? null : getPasswordSetupModeFromLocation();
  const effectivePasswordSetupMode = passwordSetupMode ?? locationPasswordSetupMode;
  const showingPasswordSetup = effectivePasswordSetupMode !== null;

  useEffect(() => {
    const rememberPreference = window.localStorage.getItem(rememberEmailPreferenceStorageKey);
    const shouldRemember = rememberPreference !== "false";
    const rememberedEmail = shouldRemember
      ? window.localStorage.getItem(rememberedEmailStorageKey)
      : null;
    rememberEmailRef.current = shouldRemember;

    window.setTimeout(() => {
      setRememberEmail(shouldRemember);
      if (rememberedEmail) setEmail(rememberedEmail);
    }, 0);
  }, []);

  const saveRememberedEmail = useCallback((nextEmail: string) => {
    const shouldRemember = rememberEmailRef.current;
    const cleanedEmail = nextEmail.trim();
    window.localStorage.setItem(rememberEmailPreferenceStorageKey, shouldRemember ? "true" : "false");
    if (shouldRemember && cleanedEmail) {
      window.localStorage.setItem(rememberedEmailStorageKey, cleanedEmail);
    } else {
      window.localStorage.removeItem(rememberedEmailStorageKey);
    }
  }, []);

  function handleRememberEmailChange(nextValue: boolean) {
    rememberEmailRef.current = nextValue;
    setRememberEmail(nextValue);
    window.localStorage.setItem(rememberEmailPreferenceStorageKey, nextValue ? "true" : "false");
    if (!nextValue) window.localStorage.removeItem(rememberedEmailStorageKey);
  }

  function showMessage(nextMessage: string, tone: FeedbackTone = "neutral") {
    setMessage(nextMessage);
    setMessageTone(tone);
  }

  useEffect(() => {
    let active = true;
    let redirectFallback: number | null = null;
    const initialPasswordSetupMode = getPasswordSetupModeFromLocation();
    const sessionCheckFallback = window.setTimeout(() => {
      if (active) {
        setCheckingSession(false);
      }
    }, sessionCheckFallbackMs);

    function finishSessionCheck() {
      window.clearTimeout(sessionCheckFallback);
      if (redirectFallback !== null) window.clearTimeout(redirectFallback);
      setCheckingSession(false);
    }

    function redirectToPortalStart(startPage: string) {
      window.clearTimeout(sessionCheckFallback);
      router.replace(startPage);
      router.refresh();

      redirectFallback = window.setTimeout(() => {
        if (!active || window.location.pathname !== "/login") return;
        window.location.replace(startPage);
      }, sessionRedirectFallbackMs);
    }

    async function resolveExistingSession() {
      let session: Session | null = null;

      try {
        const response = await supabase.auth.getSession();
        session = response.data.session;
      } catch {
        if (active) {
          finishSessionCheck();
        }
        return;
      }

      if (!active) return;

      if (session?.user && initialPasswordSetupMode) {
        setPasswordSetupMode(initialPasswordSetupMode);
        setEmail(session.user.email ?? "");
        if (session.user.email) saveRememberedEmail(session.user.email);
        finishSessionCheck();
        return;
      }

      if (session?.user) {
        const startPage = normalizePortalStartPage(
          session.user.user_metadata?.default_start_page as string | undefined
        );

        redirectToPortalStart(startPage);
        return;
      }

      finishSessionCheck();
    }

    void resolveExistingSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;

      const locationMode = getPasswordSetupModeFromLocation();
      const effectiveMode = event === "PASSWORD_RECOVERY" ? "recovery" : locationMode;

      if (session?.user && effectiveMode) {
        setPasswordSetupMode(effectiveMode);
        setEmail(session.user.email ?? "");
        if (session.user.email) saveRememberedEmail(session.user.email);
        finishSessionCheck();
        return;
      }

      if (session?.user) {
        const startPage = normalizePortalStartPage(
          session.user.user_metadata?.default_start_page as string | undefined
        );

        redirectToPortalStart(startPage);
        return;
      }

      finishSessionCheck();
    });

    return () => {
      active = false;
      window.clearTimeout(sessionCheckFallback);
      if (redirectFallback !== null) window.clearTimeout(redirectFallback);
      subscription.unsubscribe();
    };
  }, [router, saveRememberedEmail]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    showMessage("");
    saveRememberedEmail(email);

    if (showingPasswordSetup) {
      if (password.length < 8) {
        showMessage("Use at least 8 characters for the new password.", "danger");
        setLoading(false);
        return;
      }

      if (password !== confirmPassword) {
        showMessage("The password confirmation does not match.", "danger");
        setLoading(false);
        return;
      }

      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) {
        showMessage(error.message, "danger");
        setLoading(false);
        return;
      }

      clearPasswordSetupUrl();
      setPasswordSetupMode(null);
      setConfirmPassword("");
      showMessage("Password saved. Taking you into the portal...", "success");

      const {
        data: { session },
      } = await supabase.auth.getSession();
      const startPage =
        normalizePortalStartPage(session?.user.user_metadata?.default_start_page as string | undefined);

      router.replace(startPage);
      router.refresh();
      setLoading(false);
      return;
    }

    if (isSignup) {
      if (!allowSelfSignup) {
        showMessage("Self-signup is disabled for this environment.", "warning");
        setLoading(false);
        return;
      }

      if (!displayName.trim()) {
        showMessage("Display name is required.", "danger");
        setLoading(false);
        return;
      }

      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: displayName.trim(),
            default_start_page: DEFAULT_PORTAL_START_PAGE,
          },
        },
      });

      if (error) {
        showMessage(error.message, "danger");
        setLoading(false);
        return;
      }

      showMessage("Account created. Check your email if confirmation is required.", "success");
      setLoading(false);
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      showMessage(getLoginFailureMessage(error.message), "danger");
      setLoading(false);
      return;
    }

    saveRememberedEmail(email);

    const startPage = normalizePortalStartPage(
      data.user?.user_metadata?.default_start_page as string | undefined
    );

    router.push(startPage);
    router.refresh();
    setLoading(false);
  }

  async function handlePasswordReset() {
    if (!email.trim()) {
      showMessage("Enter your email first, then use the reset link.", "warning");
      return;
    }

    saveRememberedEmail(email);
    setSendingReset(true);
    showMessage("");

    const response = await fetch("/api/auth/password-reset", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: email.trim(),
      }),
    });

    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
      message?: string;
    };

    setSendingReset(false);

    if (!response.ok) {
      showMessage(payload.error || "The password reset request could not be sent.", "danger");
      return;
    }

    showMessage(payload.message || "Password reset email sent.", "success");
  }

  const heroTitle = useMemo(() => {
    if (showingPasswordSetup) {
      return effectivePasswordSetupMode === "setup"
        ? "Set your portal password"
        : "Choose a new password";
    }
    return "Operations portal";
  }, [effectivePasswordSetupMode, showingPasswordSetup]);

  const heroCopy = useMemo(() => {
    if (showingPasswordSetup) {
      return effectivePasswordSetupMode === "setup"
        ? "Use this one-time setup link to choose your password and finish getting into the portal."
        : "Set a new password to get back into the workspace.";
    }
    return "Secure access for scheduling, jobs, customers, documents, and follow-up.";
  }, [effectivePasswordSetupMode, showingPasswordSetup]);

  const formTitle = useMemo(() => {
    if (showingPasswordSetup) {
      return effectivePasswordSetupMode === "setup" ? "Set Password" : "Reset Password";
    }
    return isSignup ? "Create Account" : "Sign In";
  }, [effectivePasswordSetupMode, isSignup, showingPasswordSetup]);

  const formSubtitle = useMemo(() => {
    if (showingPasswordSetup) {
      return effectivePasswordSetupMode === "setup"
        ? "This link came from your workspace setup email."
        : "This link came from your password reset email.";
    }
    return isSignup ? "Set the name people should see across the portal." : "Sign in with your work account.";
  }, [effectivePasswordSetupMode, isSignup, showingPasswordSetup]);

  if (checkingSession) {
    return <AuthStateScreen state="checking" />;
  }

  return (
    <LoginPageView
      allowSelfSignup={allowSelfSignup}
      confirmPassword={confirmPassword}
      displayName={displayName}
      email={email}
      formSubtitle={formSubtitle}
      formTitle={formTitle}
      heroCopy={heroCopy}
      heroTitle={heroTitle}
      isSignup={isSignup}
      loading={loading}
      message={message}
      messageTone={messageTone}
      password={password}
      rememberEmail={rememberEmail}
      sendingReset={sendingReset}
      showingPasswordSetup={showingPasswordSetup}
      onConfirmPasswordChange={setConfirmPassword}
      onDisplayNameChange={setDisplayName}
      onEmailChange={setEmail}
      onPasswordChange={setPassword}
      onPasswordReset={() => void handlePasswordReset()}
      onRememberEmailChange={handleRememberEmailChange}
      onSignupToggle={() => {
        setIsSignup(!isSignup);
        showMessage("");
      }}
      onSubmit={handleSubmit}
    />
  );
}
