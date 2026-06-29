import type { ReactNode } from "react";
import AddressAutocompleteField from "@/components/address-autocomplete-field";
import { FeedbackMessage } from "@/components/feedback-state";
import type { PickedLineItem } from "@/components/line-item-picker-modal";
import { formatAddressSelectionForSingleField } from "@/lib/address-autocomplete";
import { getDisplayPhone } from "@/lib/contact-fields";
import { cleanDisplayValue } from "@/lib/job-workflow";
import {
  ADD_NEW_CUSTOMER_VALUE,
  JOB_TYPE_OPTIONS,
  MATERIAL_TYPE_OPTIONS,
  type CustomerOption,
  UNIT_OPTIONS,
} from "@/lib/new-job-page-helpers";

export function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
      {children}
    </label>
  );
}

export function NewJobCoreFormSection({
  loadingCustomers,
  isCustomerLocked,
  customers,
  customerId,
  jobType,
  materialType,
  laborPoPreview,
  quantity,
  unit,
  selectedCatalogLineItems,
  installAddress,
  notes,
  onCustomerChange,
  onJobTypeChange,
  onMaterialTypeChange,
  onQuantityChange,
  onUnitChange,
  onRemoveCatalogLineItem,
  onOpenLineItemPicker,
  onInstallAddressChange,
  onNotesChange,
}: {
  loadingCustomers: boolean;
  isCustomerLocked: boolean;
  customers: CustomerOption[];
  customerId: string;
  jobType: string;
  materialType: string;
  laborPoPreview: Array<{ label: string; poNumber: string }>;
  quantity: string;
  unit: string;
  selectedCatalogLineItems: PickedLineItem[];
  installAddress: string;
  notes: string;
  onCustomerChange: (value: string) => void;
  onJobTypeChange: (value: string) => void;
  onMaterialTypeChange: (value: string) => void;
  onQuantityChange: (value: string) => void;
  onUnitChange: (value: string) => void;
  onRemoveCatalogLineItem: (materialKey: string) => void;
  onOpenLineItemPicker: () => void;
  onInstallAddressChange: (value: string) => void;
  onNotesChange: (value: string) => void;
}) {
  return (
    <section className="panel-section p-4">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Core Job Info
        </div>
        <h3 className="mt-1 text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
          Intake essentials
        </h3>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="md:col-span-2">
          <FieldLabel>Customer</FieldLabel>
          <select
            value={customerId}
            onChange={(e) => onCustomerChange(e.target.value)}
            className={`w-full border px-3 py-2.5 text-sm outline-none transition ${
              isCustomerLocked
                ? "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-muted)]"
                : "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-strong)] focus:border-[var(--line-strong)] focus:bg-white"
            }`}
            required
            disabled={loadingCustomers || isCustomerLocked}
          >
            <option value="">
              {loadingCustomers ? "Loading customers..." : "Select customer"}
            </option>
            {!isCustomerLocked && (
              <option value={ADD_NEW_CUSTOMER_VALUE}>+ Add New Customer</option>
            )}
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {cleanDisplayValue(customer.name) || "Unnamed"}
                {getDisplayPhone(customer.phone) ? ` - ${getDisplayPhone(customer.phone)}` : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <FieldLabel>Job Type</FieldLabel>
          <select
            value={jobType}
            onChange={(e) => onJobTypeChange(e.target.value)}
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5 text-sm text-[var(--ink-strong)] outline-none transition focus:border-[var(--line-strong)] focus:bg-white"
          >
            {JOB_TYPE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div>
          <FieldLabel>Installation Type</FieldLabel>
          <select
            value={materialType}
            onChange={(e) => onMaterialTypeChange(e.target.value)}
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5 text-sm text-[var(--ink-strong)] outline-none transition focus:border-[var(--line-strong)] focus:bg-white"
          >
            {MATERIAL_TYPE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
            <FieldLabel>PO Preview</FieldLabel>
            <div className="grid gap-2 sm:grid-cols-2">
              {laborPoPreview.map((item) => (
                <div key={item.poNumber} className="border border-[var(--line-soft)] bg-white px-3 py-2">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                    {item.label}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">{item.poNumber}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
          <FieldLabel>Labor Quantity</FieldLabel>
          <input
            type="number"
            step="0.25"
            value={quantity}
            onChange={(e) => onQuantityChange(e.target.value)}
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5 text-sm text-[var(--ink-strong)] outline-none transition placeholder:text-[var(--ink-muted)] focus:border-[var(--line-strong)] focus:bg-white"
            placeholder="Example: 10.5"
          />
        </div>

        <div>
          <FieldLabel>Unit</FieldLabel>
          <select
            value={unit}
            onChange={(e) => onUnitChange(e.target.value)}
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5 text-sm text-[var(--ink-strong)] outline-none transition focus:border-[var(--line-strong)] focus:bg-white"
          >
            {UNIT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <div className="flex flex-col gap-3 border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <FieldLabel>Line Items</FieldLabel>
              {selectedCatalogLineItems.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {selectedCatalogLineItems.map((item) => (
                    <span
                      key={item.materialKey}
                      className="inline-flex items-center gap-2 border border-[var(--line-soft)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink-soft)]"
                    >
                      {item.materialLabel}
                      <span className="text-[var(--ink-muted)]">
                        {item.pickerQuantity} {item.unit === "SYD" ? "SY" : item.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveCatalogLineItem(item.materialKey)}
                        className="text-[var(--ink-muted)] hover:text-[var(--ink-strong)]"
                        aria-label={`Remove ${item.materialLabel}`}
                      >
                        x
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-[var(--ink-muted)]">No extra work lines added.</div>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenLineItemPicker}
              className="ops-primary-action w-fit px-3 py-2 text-sm font-semibold"
            >
              Add Work Line
            </button>
          </div>
        </div>

        <div className="md:col-span-2">
          <FieldLabel>Install Address</FieldLabel>
          <AddressAutocompleteField
            id="new-job-install-address"
            value={installAddress}
            onChange={onInstallAddressChange}
            onAddressSelect={(selection) => {
              onInstallAddressChange(formatAddressSelectionForSingleField(selection));
            }}
            inputClassName="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5 text-sm text-[var(--ink-strong)] outline-none transition placeholder:text-[var(--ink-muted)] focus:border-[var(--line-strong)] focus:bg-white"
            placeholder="Start typing the jobsite address"
            required
          />
        </div>

        <div className="md:col-span-2">
          <FieldLabel>Internal Notes</FieldLabel>
          <textarea
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            rows={5}
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5 text-sm text-[var(--ink-strong)] outline-none transition placeholder:text-[var(--ink-muted)] focus:border-[var(--line-strong)] focus:bg-white"
            placeholder="Anything the office should know before this job moves into the next stage."
          />
        </div>
      </div>
    </section>
  );
}

export function NewJobStatusSidebar({
  materialReceived,
  derivedStatus,
  message,
  saving,
  createDisabled,
  submitLabel,
  onMaterialReceivedChange,
}: {
  materialReceived: boolean;
  derivedStatus: string;
  message: string;
  saving: boolean;
  createDisabled: boolean;
  submitLabel: string;
  onMaterialReceivedChange: (value: boolean) => void;
}) {
  return (
    <section className="space-y-5">
      <div className="panel-section p-4">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Starting Status
        </div>
        <h3 className="mt-1 text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
          Material readiness
        </h3>

        <label
          className={`mt-4 flex items-start gap-3 border px-3 py-3 ${
            materialReceived
              ? "border-slate-300 bg-white"
              : "border-[var(--line-soft)] bg-[var(--panel-alt)]"
          }`}
        >
          <input
            type="checkbox"
            checked={materialReceived}
            onChange={(event) => onMaterialReceivedChange(event.target.checked)}
            className="mt-1"
          />
          <div>
            <div className="text-sm font-medium text-[var(--ink-strong)]">Material Received</div>
          </div>
        </label>

        <div className="mt-4 border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
          <div className="text-sm text-[var(--ink-muted)]">Status Preview</div>
          <div className="mt-2 text-lg font-semibold text-[var(--ink-strong)]">{derivedStatus}</div>
        </div>
      </div>

      {message ? <FeedbackMessage>{message}</FeedbackMessage> : null}

      <div className="panel-section p-3">
        <button
          type="submit"
          disabled={saving || createDisabled}
          className="ops-primary-action w-full px-5 py-3 text-sm font-semibold disabled:opacity-50"
        >
          {saving ? "Creating..." : submitLabel}
        </button>
      </div>
    </section>
  );
}
