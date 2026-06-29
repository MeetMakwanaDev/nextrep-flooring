import InstallerPayAliasChips from "@/components/installer-pay-alias-chips";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import TableMessageRow from "@/components/table-message-row";
import type { InstallerPayRate } from "@/lib/installer-pay";
import {
  PAY_RATE_UNITS,
  formatMoney,
  toRateForm,
  type RateFormState,
} from "@/lib/installer-pay-rates-page-helpers";

export function RateInput({
  disabled = false,
  label,
  onChange,
  placeholder,
  value,
}: {
  disabled?: boolean;
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  value: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        {label}
      </span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] disabled:bg-[var(--panel-alt)] disabled:opacity-70"
      />
    </label>
  );
}

export function RateUnitSelect({
  disabled = false,
  onChange,
  value,
}: {
  disabled?: boolean;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        Unit
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] disabled:opacity-60"
      >
        {PAY_RATE_UNITS.map((unit) => (
          <option key={unit} value={unit}>
            {unit}
          </option>
        ))}
      </select>
    </label>
  );
}

export function InstallerPayRatesTable({
  loading,
  rateForms,
  visibleRates,
  onOpenRateEditor,
}: {
  loading: boolean;
  rateForms: Record<string, RateFormState>;
  visibleRates: InstallerPayRate[];
  onOpenRateEditor: (rate: InstallerPayRate) => void;
}) {
  return (
    <div className="table-wrap mt-5">
      <table className="ops-table">
        <thead>
          <tr>
            <th>Line Item</th>
            <th>Abbrev.</th>
            <th>Unit</th>
            <th>Payout</th>
            <th>Notes</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <TableMessageRow colSpan={6} label="Loading pay rates..." />
          ) : visibleRates.length === 0 ? (
            <TableMessageRow colSpan={6} label="No installer pay rates are configured." />
          ) : (
            visibleRates.map((rate) => {
              const form = rateForms[rate.id] ?? toRateForm(rate);
              return (
                <tr
                  key={rate.id}
                  tabIndex={0}
                  role="button"
                  onClick={() => onOpenRateEditor(rate)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onOpenRateEditor(rate);
                    }
                  }}
                  className="cursor-pointer outline-none transition hover:bg-[var(--panel-alt)] focus:bg-[var(--panel-alt)]"
                >
                  <td className="min-w-[190px]">
                    <div className="font-semibold text-[var(--ink-strong)]">
                      {form.materialLabel || "Unnamed line"}
                    </div>
                  </td>
                  <td className="min-w-[180px]">
                    <div className="font-medium text-[var(--ink-soft)]">{form.materialKey || "--"}</div>
                    <InstallerPayAliasChips materialKey={form.materialKey} />
                  </td>
                  <td>{form.unit || "--"}</td>
                  <td>
                    <span className="font-semibold text-[var(--ink-strong)]">
                      {formatMoney(form.rateAmount || rate.rate_amount)}
                    </span>
                  </td>
                  <td className="min-w-[220px]">
                    <span className="text-sm text-[var(--ink-soft)]">{form.notes || "--"}</span>
                  </td>
                  <td>
                    <span className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-2 py-1 text-xs font-semibold text-[var(--ink-soft)]">
                      {form.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export function InstallerPayRateEditorModal({
  canManageRates,
  editingRateForm,
  saving,
  onClose,
  onSave,
  onUpdateRateForm,
}: {
  canManageRates: boolean;
  editingRateForm: RateFormState;
  saving: boolean;
  onClose: () => void;
  onSave: () => void;
  onUpdateRateForm: (patch: Partial<RateFormState>) => void;
}) {
  return (
    <OperationalDrilldownModal
      eyebrow="Installer Pay Line"
      title={editingRateForm.materialLabel || "Pay rate"}
      subtitle="Review the saved line before updating the rate book."
      onClose={onClose}
      busy={saving}
      maxWidthClassName="max-w-4xl"
      bodyClassName="p-5"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => onUpdateRateForm({ isActive: !editingRateForm.isActive })}
            disabled={!canManageRates || saving}
            className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
          >
            {editingRateForm.isActive ? "Mark Inactive" : "Mark Active"}
          </button>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--ink-soft)] disabled:opacity-50"
            >
              Close
            </button>
            {canManageRates && (
              <button
                type="button"
                onClick={onSave}
                disabled={saving}
                className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-45"
              >
                {saving ? "Saving..." : "Save Rate"}
              </button>
            )}
          </div>
        </div>
      }
    >
      <div className="grid gap-4 md:grid-cols-2">
        <RateInput
          label="Line Item"
          value={editingRateForm.materialLabel}
          onChange={(value) => onUpdateRateForm({ materialLabel: value })}
          disabled={!canManageRates}
        />
        <RateInput
          label="Abbrev."
          value={editingRateForm.materialKey}
          onChange={(value) => onUpdateRateForm({ materialKey: value })}
          disabled={!canManageRates}
        />
        <RateUnitSelect
          value={editingRateForm.unit}
          onChange={(unit) => onUpdateRateForm({ unit })}
          disabled={!canManageRates}
        />
        <RateInput
          label="Payout"
          value={editingRateForm.rateAmount}
          onChange={(value) => onUpdateRateForm({ rateAmount: value })}
          placeholder="0.00"
          disabled={!canManageRates}
        />
        <RateInput
          label="Notes"
          value={editingRateForm.notes}
          onChange={(value) => onUpdateRateForm({ notes: value })}
          disabled={!canManageRates}
        />
        <label className="flex items-center gap-3 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm font-medium text-[var(--ink-soft)]">
          <input
            type="checkbox"
            checked={editingRateForm.isActive}
            onChange={(event) => onUpdateRateForm({ isActive: event.target.checked })}
            disabled={!canManageRates}
          />
          Active line
        </label>
        <div className="md:col-span-2">
          <InstallerPayAliasChips materialKey={editingRateForm.materialKey} />
        </div>
      </div>
    </OperationalDrilldownModal>
  );
}
