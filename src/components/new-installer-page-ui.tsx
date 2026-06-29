"use client";

import Link from "next/link";
import type { FormEventHandler } from "react";
import { FeedbackMessage } from "@/components/feedback-state";
import {
  FieldLabel,
  fieldControlClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/form-ui";
import { getPhoneFieldIssue } from "@/lib/contact-fields";

type NewInstallerWorkspaceProps = {
  name: string;
  company: string;
  phone: string;
  email: string;
  notes: string;
  saving: boolean;
  message: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onNameChange: (value: string) => void;
  onCompanyChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onNotesChange: (value: string) => void;
};

export function NewInstallerWorkspace({
  name,
  company,
  phone,
  email,
  notes,
  saving,
  message,
  onSubmit,
  onNameChange,
  onCompanyChange,
  onPhoneChange,
  onEmailChange,
  onNotesChange,
}: NewInstallerWorkspaceProps) {
  return (
    <>
      <section className="panel-section p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Installer Intake
            </div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
              New Installer
            </h2>
          </div>

          <Link href="/installers" className={secondaryButtonClassName}>
            Back to Installers
          </Link>
        </div>
      </section>

      <form onSubmit={onSubmit} className="panel-section p-5">
        <fieldset className="grid gap-5 md:grid-cols-2">
          <div>
            <FieldLabel>Installer Name</FieldLabel>
            <input
              type="text"
              autoComplete="name"
              className={fieldControlClassName}
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder="Installer name"
              required
            />
          </div>

          <div>
            <FieldLabel optional>Company</FieldLabel>
            <input
              className={fieldControlClassName}
              value={company}
              onChange={(event) => onCompanyChange(event.target.value)}
              placeholder="Company"
            />
          </div>

          <div>
            <FieldLabel optional>Phone</FieldLabel>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              className={fieldControlClassName}
              value={phone}
              onChange={(event) => onPhoneChange(event.target.value)}
              placeholder="Installer phone"
            />
            {getPhoneFieldIssue(phone) ? (
              <div className="mt-2 text-xs font-semibold text-[var(--accent-dark)]">
                {getPhoneFieldIssue(phone)}
              </div>
            ) : null}
          </div>

          <div>
            <FieldLabel optional>Email</FieldLabel>
            <input
              type="email"
              autoComplete="email"
              className={fieldControlClassName}
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              placeholder="Installer email"
            />
          </div>

          <div className="md:col-span-2">
            <FieldLabel optional>Notes</FieldLabel>
            <textarea
              className={fieldControlClassName}
              value={notes}
              onChange={(event) => onNotesChange(event.target.value)}
              rows={5}
              placeholder="Crew preferences, coverage, or office notes"
            />
          </div>
        </fieldset>

        {message ? (
          <div className="mt-5">
            <FeedbackMessage tone="danger">{message}</FeedbackMessage>
          </div>
        ) : null}

        <div className="mt-6 flex justify-end">
          <button type="submit" disabled={saving} className={primaryButtonClassName}>
            {saving ? "Saving..." : "Save Installer"}
          </button>
        </div>
      </form>
    </>
  );
}
