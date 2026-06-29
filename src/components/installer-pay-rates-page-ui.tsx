import Link from "next/link";
import { FeedbackMessage } from "@/components/feedback-state";
import {
  InstallerPayRateEditorModal,
  InstallerPayRatesTable,
  RateInput,
  RateUnitSelect,
} from "@/components/installer-pay-rates-table";
import type { InstallerPayRate } from "@/lib/installer-pay";
import type { RateFormState } from "@/lib/installer-pay-rates-page-helpers";

type InstallerPayRatesWorkspaceProps = {
  activeCount: number;
  addingStarterRates: boolean;
  canManageRates: boolean;
  creating: boolean;
  editingRate: InstallerPayRate | null;
  editingRateForm: RateFormState | null;
  loading: boolean;
  message: string;
  missingStarterRatesCount: number;
  newRate: RateFormState;
  rateForms: Record<string, RateFormState>;
  ratesCount: number;
  savingEditor: boolean;
  showInactiveRates: boolean;
  visibleRates: InstallerPayRate[];
  onAddStarterRates: () => void;
  onCloseEditor: () => void;
  onCreateRate: () => void;
  onNewRateChange: (patch: Partial<RateFormState>) => void;
  onOpenRateEditor: (rate: InstallerPayRate) => void;
  onRefresh: () => void;
  onSaveEditor: () => void;
  onShowInactiveRatesChange: (value: boolean) => void;
  onUpdateEditingRateForm: (patch: Partial<RateFormState>) => void;
};

export function InstallerPayRatesWorkspace({
  activeCount,
  addingStarterRates,
  canManageRates,
  creating,
  editingRate,
  editingRateForm,
  loading,
  message,
  missingStarterRatesCount,
  newRate,
  rateForms,
  ratesCount,
  savingEditor,
  showInactiveRates,
  visibleRates,
  onAddStarterRates,
  onCloseEditor,
  onCreateRate,
  onNewRateChange,
  onOpenRateEditor,
  onRefresh,
  onSaveEditor,
  onShowInactiveRatesChange,
  onUpdateEditingRateForm,
}: InstallerPayRatesWorkspaceProps) {
  return (
    <>
      <InstallerPayRatesHero />

      <section className="grid gap-4 md:grid-cols-3">
        <InstallerPayRatesMetric label="Active Lines" value={String(activeCount)} />
        <InstallerPayRatesMetric label="Total Lines" value={String(ratesCount)} />
        <InstallerPayRatesMetric label="Editing" value={canManageRates ? "Admin" : "View"} />
      </section>

      {message ? <FeedbackMessage>{message}</FeedbackMessage> : null}

      {!canManageRates ? (
        <FeedbackMessage tone="warning">
          Rate editing is limited to admins. This page is view-only for your role.
        </FeedbackMessage>
      ) : null}

      {canManageRates ? (
        <>
          <InstallerPayStarterLinesPanel
            addingStarterRates={addingStarterRates}
            missingStarterRatesCount={missingStarterRatesCount}
            onAddStarterRates={onAddStarterRates}
          />
          <InstallerPayNewRatePanel
            creating={creating}
            newRate={newRate}
            onCreateRate={onCreateRate}
            onNewRateChange={onNewRateChange}
          />
        </>
      ) : null}

      <InstallerPayRateBookPanel
        loading={loading}
        rateForms={rateForms}
        showInactiveRates={showInactiveRates}
        visibleRates={visibleRates}
        onOpenRateEditor={onOpenRateEditor}
        onRefresh={onRefresh}
        onShowInactiveRatesChange={onShowInactiveRatesChange}
      />

      {editingRate && editingRateForm ? (
        <InstallerPayRateEditorModal
          canManageRates={canManageRates}
          editingRateForm={editingRateForm}
          saving={savingEditor}
          onClose={onCloseEditor}
          onSave={onSaveEditor}
          onUpdateRateForm={onUpdateEditingRateForm}
        />
      ) : null}
    </>
  );
}

function InstallerPayRatesHero() {
  return (
    <section className="panel-shell p-6 lg:p-7">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="inline-block border border-[var(--line-soft)] bg-white/75 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Rate Book
          </div>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--ink-strong)]">
            Installer pay rate book
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--ink-soft)]">
            Maintain the clean line-item descriptions used for installer pay review. Add sheet vinyl, stair work, custom labor, or any other payout line as its own rule.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/installer-pay"
            className="border border-[var(--line-soft)] bg-white px-4 py-3 text-sm font-medium text-[var(--ink-soft)]"
          >
            Installer Pay
          </Link>
          <Link
            href="/installers"
            className="border border-[var(--line-soft)] bg-white px-4 py-3 text-sm font-medium text-[var(--ink-soft)]"
          >
            Installers
          </Link>
        </div>
      </div>
    </section>
  );
}

function InstallerPayRatesMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel-section p-5">
      <div className="text-sm text-[var(--ink-muted)]">{label}</div>
      <div className="mt-2 text-3xl font-semibold text-[var(--ink-strong)]">{value}</div>
    </div>
  );
}

function InstallerPayStarterLinesPanel({
  addingStarterRates,
  missingStarterRatesCount,
  onAddStarterRates,
}: {
  addingStarterRates: boolean;
  missingStarterRatesCount: number;
  onAddStarterRates: () => void;
}) {
  return (
    <section className="panel-section p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Starter Lines
          </div>
          <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
            Clean installer pay descriptions
          </h3>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--ink-muted)]">
            Adds the line items selected from the Waterbury list using readable descriptions and site-style abbreviations. Payouts stay blank until reviewed.
          </p>
        </div>
        <button
          type="button"
          onClick={onAddStarterRates}
          disabled={addingStarterRates || missingStarterRatesCount === 0}
          className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-45"
        >
          {missingStarterRatesCount === 0
            ? "Starter Lines Added"
            : addingStarterRates
              ? "Adding..."
              : "Add Starter Lines"}
        </button>
      </div>
    </section>
  );
}

function InstallerPayNewRatePanel({
  creating,
  newRate,
  onCreateRate,
  onNewRateChange,
}: {
  creating: boolean;
  newRate: RateFormState;
  onCreateRate: () => void;
  onNewRateChange: (patch: Partial<RateFormState>) => void;
}) {
  return (
    <section className="panel-section p-6">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
        Add Line
      </div>
      <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
        New pay line
      </h3>
      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-[1.1fr_1fr_120px_140px_1.2fr_auto]">
        <RateInput
          label="Line Item"
          value={newRate.materialLabel}
          onChange={(value) => onNewRateChange({ materialLabel: value })}
          placeholder="Sheet vinyl install, cap-a-tread, custom work"
        />
        <RateInput
          label="Abbrev."
          value={newRate.materialKey}
          onChange={(value) => onNewRateChange({ materialKey: value })}
          placeholder="Leave blank to auto-create"
        />
        <RateUnitSelect
          value={newRate.unit}
          onChange={(unit) => onNewRateChange({ unit })}
        />
        <RateInput
          label="Payout"
          value={newRate.rateAmount}
          onChange={(value) => onNewRateChange({ rateAmount: value })}
          placeholder="0.00"
        />
        <RateInput
          label="Notes"
          value={newRate.notes}
          onChange={(value) => onNewRateChange({ notes: value })}
          placeholder="When this applies"
        />
        <div className="flex items-end">
          <button
            type="button"
            onClick={onCreateRate}
            disabled={creating}
            className="w-full border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-45"
          >
            {creating ? "Adding..." : "Add"}
          </button>
        </div>
      </div>
    </section>
  );
}

function InstallerPayRateBookPanel({
  loading,
  rateForms,
  showInactiveRates,
  visibleRates,
  onOpenRateEditor,
  onRefresh,
  onShowInactiveRatesChange,
}: {
  loading: boolean;
  rateForms: Record<string, RateFormState>;
  showInactiveRates: boolean;
  visibleRates: InstallerPayRate[];
  onOpenRateEditor: (rate: InstallerPayRate) => void;
  onRefresh: () => void;
  onShowInactiveRatesChange: (value: boolean) => void;
}) {
  return (
    <section className="panel-section p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Line Items
          </div>
          <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
            Pay rate book
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-[var(--ink-muted)]">
            <input
              type="checkbox"
              checked={showInactiveRates}
              onChange={(event) => onShowInactiveRatesChange(event.target.checked)}
            />
            Show inactive
          </label>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--ink-soft)] disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      <InstallerPayRatesTable
        loading={loading}
        rateForms={rateForms}
        visibleRates={visibleRates}
        onOpenRateEditor={onOpenRateEditor}
      />
    </section>
  );
}
