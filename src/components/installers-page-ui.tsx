"use client";

import Link from "next/link";
import { FeedbackMessage } from "@/components/feedback-state";
import InlineRepairLink from "@/components/inline-repair-link";
import type { QueueFilterStripItem } from "@/components/queue-filter-strip";
import SearchSuggestionInput, { type SearchSuggestion } from "@/components/search-suggestion-input";
import TableMessageRow from "@/components/table-message-row";
import { getDisplayPhone, getPhoneFieldIssue } from "@/lib/contact-fields";

export type InstallerDirectoryRow = {
  id: string;
  name: string | null;
  company: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
};

export type InstallerDirectoryFilter =
  | "all"
  | "missing_contact"
  | "missing_company"
  | "missing_phone"
  | "missing_email";

export const INSTALLER_SEARCH_SUGGESTION_LIMIT = 12;

export function cleanInstallerDisplayValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "edit") return null;
  return trimmed;
}

export function getInstallerProfileCompleteness(installer: InstallerDirectoryRow) {
  const hasCompany = Boolean(cleanInstallerDisplayValue(installer.company));
  const hasPhone = Boolean(getDisplayPhone(installer.phone));
  const hasEmail = Boolean(cleanInstallerDisplayValue(installer.email));

  return {
    hasCompany,
    hasPhone,
    hasEmail,
    hasContact: hasPhone || hasEmail,
  };
}

type InstallerDirectorySectionProps = {
  message: string;
  loading: boolean;
  installers: InstallerDirectoryRow[];
  filtered: InstallerDirectoryRow[];
  search: string;
  onSearchChange: (value: string) => void;
  suggestions: SearchSuggestion[];
  filterItems: QueueFilterStripItem[];
};

export function InstallerDirectorySection({
  message,
  loading,
  installers,
  filtered,
  search,
  onSearchChange,
  suggestions,
  filterItems,
}: InstallerDirectorySectionProps) {
  return (
    <section className="panel-section overflow-hidden">
      {message ? <FeedbackMessage className="mb-5">{message}</FeedbackMessage> : null}

      <div className="flex flex-col gap-3 border-b border-[var(--line-soft)] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--ink-strong)]">Installers</h2>
          <div className="mt-1 text-sm font-medium text-[var(--ink-muted)]">
            {filtered.length} of {installers.length} installer{installers.length === 1 ? "" : "s"}
          </div>
        </div>
        <Link href="/installers/new" className="ops-primary-action w-fit px-3.5 py-2 text-sm font-semibold">
          Add Installer
        </Link>
      </div>

      <div className="grid gap-3 border-b border-[var(--line-soft)] px-4 py-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <SearchSuggestionInput
          id="installer-search"
          placeholder="Search installers..."
          value={search}
          onChange={onSearchChange}
          suggestions={suggestions}
          className="w-full"
        />
        <nav
          aria-label="Installer directory filters"
          className="flex gap-4 overflow-x-auto text-sm font-semibold text-[var(--ink-muted)]"
        >
          {filterItems.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={`${item.active ? "Showing" : "Show"} ${item.label}: ${item.value}${
                item.title ? `. ${item.title}` : ""
              }`}
              aria-pressed={item.active}
              title={item.title}
              onClick={item.onClick}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 py-2 ${
                item.active
                  ? "border-[var(--accent)] text-[var(--ink-strong)]"
                  : "border-transparent hover:border-[var(--line-strong)] hover:text-[var(--ink-strong)]"
              }`}
            >
              <span>{item.label}</span>
              <span className="text-xs font-medium text-[var(--ink-muted)]">{item.value}</span>
            </button>
          ))}
        </nav>
      </div>

      <div className="table-wrap">
        <table className="ops-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Company</th>
              <th>Phone</th>
              <th>Email</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableMessageRow colSpan={4} label="Loading installers..." />
            ) : filtered.length === 0 ? (
              <TableMessageRow colSpan={4} label="No installers found." />
            ) : (
              filtered.map((installer) => <InstallerDirectoryRowView key={installer.id} installer={installer} />)
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function InstallerDirectoryRowView({ installer }: { installer: InstallerDirectoryRow }) {
  const installerPhone = getDisplayPhone(installer.phone);
  const installerPhoneIssue = getPhoneFieldIssue(installer.phone);
  const installerEmail = cleanInstallerDisplayValue(installer.email);
  const installerCompany = cleanInstallerDisplayValue(installer.company);
  const installerName = cleanInstallerDisplayValue(installer.name) || "Unnamed Installer";

  return (
    <tr>
      <td className="font-medium text-[var(--ink-strong)]">
        <Link
          href={`/installers/${installer.id}`}
          className="font-semibold underline-offset-2 hover:text-[var(--accent)] hover:underline"
        >
          {installerName}
        </Link>
      </td>
      <td>
        {installerCompany ? (
          <Link
            href={`/installers/${installer.id}?focus=company`}
            className="underline-offset-2 hover:text-[var(--accent)] hover:underline"
          >
            {installerCompany}
          </Link>
        ) : (
          <InlineRepairLink
            href={`/installers/${installer.id}?focus=company`}
            ariaLabel={`Add company for ${installerName}`}
          >
            Add Company
          </InlineRepairLink>
        )}
      </td>
      <td>
        {installerPhone ? (
          <a href={`tel:${installerPhone}`} className="underline-offset-2 hover:text-[var(--accent)] hover:underline">
            {installerPhone}
          </a>
        ) : (
          <InlineRepairLink
            href={`/installers/${installer.id}?focus=phone`}
            ariaLabel={`${installerPhoneIssue ? "Review phone" : "Add phone"} for ${installerName}`}
          >
            {installerPhoneIssue ? "Review Phone" : "Add Phone"}
          </InlineRepairLink>
        )}
      </td>
      <td>
        {installerEmail ? (
          <a href={`mailto:${installerEmail}`} className="underline-offset-2 hover:text-[var(--accent)] hover:underline">
            {installerEmail}
          </a>
        ) : (
          <InlineRepairLink
            href={`/installers/${installer.id}?focus=email`}
            ariaLabel={`Add email for ${installerName}`}
          >
            Add Email
          </InlineRepairLink>
        )}
      </td>
    </tr>
  );
}
