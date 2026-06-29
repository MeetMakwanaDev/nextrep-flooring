"use client";

import type { FormEvent, ReactNode } from "react";
import Image from "next/image";
import { FeedbackMessage, type FeedbackTone } from "@/components/feedback-state";
import {
  FieldLabel,
  fieldControlClassName,
  primaryButtonClassName,
} from "@/components/form-ui";

type LoginPageViewProps = {
  allowSelfSignup: boolean;
  confirmPassword: string;
  displayName: string;
  email: string;
  formSubtitle: string;
  formTitle: string;
  heroCopy: string;
  heroTitle: string;
  isSignup: boolean;
  loading: boolean;
  message: string;
  messageTone: FeedbackTone;
  password: string;
  rememberEmail: boolean;
  sendingReset: boolean;
  showingPasswordSetup: boolean;
  onConfirmPasswordChange: (value: string) => void;
  onDisplayNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onPasswordReset: () => void;
  onRememberEmailChange: (value: boolean) => void;
  onSignupToggle: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export function LoginPageView({
  allowSelfSignup,
  confirmPassword,
  displayName,
  email,
  formSubtitle,
  formTitle,
  heroCopy,
  heroTitle,
  isSignup,
  loading,
  message,
  messageTone,
  password,
  rememberEmail,
  sendingReset,
  showingPasswordSetup,
  onConfirmPasswordChange,
  onDisplayNameChange,
  onEmailChange,
  onPasswordChange,
  onPasswordReset,
  onRememberEmailChange,
  onSignupToggle,
  onSubmit,
}: LoginPageViewProps) {
  return (
    <main className="min-h-screen bg-[var(--app-bg)] px-6 py-12 text-[var(--ink-strong)]">
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[0.95fr_0.75fr]">
        <section className="panel-shell flex flex-col justify-between p-8 lg:p-10">
          <div>
            <Image
              src="/next-step-logo.png"
              alt="Next Step Flooring"
              width={210}
              height={100}
              priority
              className="h-auto w-[190px] sm:w-[210px]"
            />
            <div className="mt-5 inline-block border border-[var(--line-soft)] bg-white/75 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              Office Portal
            </div>
            <h1 className="mt-4 text-[2.65rem] font-semibold tracking-tight text-[var(--ink-strong)]">
              {heroTitle}
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-7 text-[var(--ink-soft)]">{heroCopy}</p>
          </div>

          <div className="mt-8 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-4 text-[13px] leading-6 text-[var(--ink-soft)]">
            Use a named staff login. Team access, password setup, and reset emails are managed from the portal.
          </div>
        </section>

        <section className="panel-section p-8">
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">{formTitle}</h2>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">{formSubtitle}</p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            {showingPasswordSetup ? (
              <PasswordSetupFields
                confirmPassword={confirmPassword}
                email={email}
                password={password}
                onConfirmPasswordChange={onConfirmPasswordChange}
                onPasswordChange={onPasswordChange}
              />
            ) : (
              <SignInFields
                displayName={displayName}
                email={email}
                isSignup={isSignup}
                password={password}
                rememberEmail={rememberEmail}
                onDisplayNameChange={onDisplayNameChange}
                onEmailChange={onEmailChange}
                onPasswordChange={onPasswordChange}
                onRememberEmailChange={onRememberEmailChange}
              />
            )}

            <button type="submit" disabled={loading} className={`w-full ${primaryButtonClassName}`}>
              {loading
                ? "Please wait..."
                : showingPasswordSetup
                  ? "Save Password"
                  : isSignup
                    ? "Create Account"
                    : "Sign In"}
            </button>

            {message ? <FeedbackMessage tone={messageTone}>{message}</FeedbackMessage> : null}
          </form>

          {!showingPasswordSetup && !isSignup ? (
            <button
              type="button"
              onClick={onPasswordReset}
              disabled={sendingReset}
              className="mt-4 text-sm text-[var(--ink-soft)] underline disabled:opacity-50"
            >
              {sendingReset ? "Sending reset..." : "Forgot password? Email me a reset link"}
            </button>
          ) : null}

          {!showingPasswordSetup && allowSelfSignup ? (
            <button
              type="button"
              onClick={onSignupToggle}
              className="mt-4 text-sm text-[var(--ink-soft)] underline"
            >
              {isSignup ? "Already have an account? Sign in" : "Need an account? Create one"}
            </button>
          ) : null}
        </section>
      </div>
    </main>
  );
}

function PasswordSetupFields({
  confirmPassword,
  email,
  password,
  onConfirmPasswordChange,
  onPasswordChange,
}: {
  confirmPassword: string;
  email: string;
  password: string;
  onConfirmPasswordChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
}) {
  return (
    <>
      <LoginField label="Account Email">
        <input
          type="email"
          name="email"
          autoComplete="username"
          className={`${fieldControlClassName} text-[var(--ink-muted)]`}
          value={email}
          disabled
        />
      </LoginField>

      <LoginField label="New Password">
        <input
          type="password"
          name="new-password"
          autoComplete="new-password"
          className={fieldControlClassName}
          value={password}
          onChange={(event) => onPasswordChange(event.target.value)}
          required
        />
      </LoginField>

      <LoginField label="Confirm Password">
        <input
          type="password"
          name="confirm-password"
          autoComplete="new-password"
          className={fieldControlClassName}
          value={confirmPassword}
          onChange={(event) => onConfirmPasswordChange(event.target.value)}
          required
        />
      </LoginField>
    </>
  );
}

function SignInFields({
  displayName,
  email,
  isSignup,
  password,
  rememberEmail,
  onDisplayNameChange,
  onEmailChange,
  onPasswordChange,
  onRememberEmailChange,
}: {
  displayName: string;
  email: string;
  isSignup: boolean;
  password: string;
  rememberEmail: boolean;
  onDisplayNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onRememberEmailChange: (value: boolean) => void;
}) {
  return (
    <>
      {isSignup ? (
        <LoginField label="Display Name">
          <input
            type="text"
            name="name"
            autoComplete="name"
            className={fieldControlClassName}
            value={displayName}
            onChange={(event) => onDisplayNameChange(event.target.value)}
            placeholder="Example: Chris"
            required
          />
        </LoginField>
      ) : null}

      <LoginField label="Email">
        <input
          type="email"
          name="email"
          autoComplete="username"
          className={fieldControlClassName}
          value={email}
          onChange={(event) => onEmailChange(event.target.value)}
          required
        />
      </LoginField>

      {!isSignup ? (
        <label className="flex items-center gap-2 text-sm text-[var(--ink-soft)]">
          <input
            type="checkbox"
            checked={rememberEmail}
            onChange={(event) => onRememberEmailChange(event.target.checked)}
            className="h-4 w-4"
          />
          Remember email on this device
        </label>
      ) : null}

      <LoginField label="Password">
        <input
          type="password"
          name="password"
          autoComplete={isSignup ? "new-password" : "current-password"}
          className={fieldControlClassName}
          value={password}
          onChange={(event) => onPasswordChange(event.target.value)}
          required
        />
      </LoginField>
    </>
  );
}

function LoginField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      {children}
    </div>
  );
}
