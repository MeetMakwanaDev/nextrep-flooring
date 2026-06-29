import Link from "next/link";

export function SalesLeadReviewRepairActions({
  needsDetails = false,
  needsQuote = false,
  needsDocuments = false,
  needsFollowUp = false,
  jobHref,
  canCreateCustomer,
  canCreateJob,
  creatingCustomer,
  creatingJob,
  onCreateCustomer,
  onCreateJob,
  onFixDetails,
  onFixDocuments,
  onFixQuote,
  onScheduleFollowUp,
}: {
  needsDetails?: boolean;
  needsQuote?: boolean;
  needsDocuments?: boolean;
  needsFollowUp?: boolean;
  jobHref?: string | null;
  canCreateCustomer: boolean;
  canCreateJob: boolean;
  creatingCustomer: boolean;
  creatingJob: boolean;
  onCreateCustomer: () => void;
  onCreateJob: () => void;
  onFixDetails: () => void;
  onFixDocuments: () => void;
  onFixQuote: () => void;
  onScheduleFollowUp: () => void;
}) {
  const showJobAction = Boolean(jobHref || canCreateJob || canCreateCustomer);
  if (!needsDetails && !needsQuote && !needsDocuments && !needsFollowUp && !showJobAction) return null;

  return (
    <div className="flex flex-wrap gap-2 border border-[var(--line-soft)] bg-white p-3">
      {needsDetails ? (
        <button
          type="button"
          onClick={onFixDetails}
          className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
        >
          Fix Details
        </button>
      ) : null}
      {needsQuote ? (
        <button
          type="button"
          onClick={onFixQuote}
          className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
        >
          Fix Quote
        </button>
      ) : null}
      {needsDocuments ? (
        <button
          type="button"
          onClick={onFixDocuments}
          className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
        >
          Fix Packet Docs
        </button>
      ) : null}
      {needsFollowUp ? (
        <button
          type="button"
          onClick={onScheduleFollowUp}
          className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
        >
          Schedule Follow-Up
        </button>
      ) : null}
      {jobHref ? (
        <Link
          href={jobHref}
          className="border border-slate-900 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          Open Job
        </Link>
      ) : canCreateJob ? (
        <button
          type="button"
          onClick={onCreateJob}
          disabled={creatingJob}
          className="border border-slate-900 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {creatingJob ? "Creating..." : "Create Job"}
        </button>
      ) : canCreateCustomer ? (
        <button
          type="button"
          onClick={onCreateCustomer}
          disabled={creatingCustomer}
          className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          {creatingCustomer ? "Creating..." : "Create Customer"}
        </button>
      ) : null}
    </div>
  );
}
