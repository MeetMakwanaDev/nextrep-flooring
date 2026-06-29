"use client";

import { useState, type FormEvent, type RefObject } from "react";
import AddressAutocompleteField from "@/components/address-autocomplete-field";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { Field, InfoBlock } from "@/components/sales-page-ui";
import type { AddressAutocompleteSelection } from "@/lib/address-autocomplete";
import { getPhoneFieldIssue } from "@/lib/contact-fields";
import { SALES_MATERIAL_OPTIONS, type SalesLead } from "@/lib/sales-workspace";
import {
  cleanDisplayValue,
  getSelectOptionsWithCurrent,
  getVisibleQuoteWorkspaceNotes,
} from "@/lib/sales-page-helpers";

type SalesLeadDetailsModalProps = {
  lead: SalesLead;
  saving: boolean;
  phoneInputRef: RefObject<HTMLInputElement | null>;
  emailInputRef: RefObject<HTMLInputElement | null>;
  addressInputRef: RefObject<HTMLInputElement | null>;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

const leadDetailInputClassName =
  "w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white";

export default function SalesLeadDetailsModal({
  lead,
  saving,
  phoneInputRef,
  emailInputRef,
  addressInputRef,
  onClose,
  onSubmit,
}: SalesLeadDetailsModalProps) {
  const phoneIssue = getPhoneFieldIssue(lead.phone);
  const [address, setAddress] = useState(cleanDisplayValue(lead.address_line1));
  const [city, setCity] = useState(cleanDisplayValue(lead.city));
  const [state, setState] = useState(cleanDisplayValue(lead.state));

  function applyAddressSelection(selection: AddressAutocompleteSelection) {
    setAddress(selection.streetAddress || selection.formattedAddress || selection.label);
    if (selection.city) setCity(selection.city);
    if (selection.state) setState(selection.state);
  }

  return (
    <OperationalDrilldownModal
      eyebrow="Lead Details"
      title={lead.lead_name}
      onClose={onClose}
      busy={saving}
      maxWidthClassName="max-w-4xl"
      bodyClassName="p-5"
    >
      <form
        id="sales-lead-details"
        key={lead.id}
        onSubmit={onSubmit}
        className="scroll-mt-28 border border-[var(--line-soft)] bg-white p-4"
      >
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
          Lead Details
        </div>
        <div className="mt-3 grid gap-3 text-sm md:grid-cols-2">
          <Field label="Phone">
            <input
              ref={phoneInputRef}
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              defaultValue={cleanDisplayValue(lead.phone)}
              className={leadDetailInputClassName}
            />
            {phoneIssue ? (
              <p className="mt-2 text-xs font-semibold text-[#8a6419]">{phoneIssue}</p>
            ) : null}
          </Field>
          <Field label="Email">
            <input
              ref={emailInputRef}
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={cleanDisplayValue(lead.email)}
              className={leadDetailInputClassName}
            />
          </Field>
          <Field label="Address" wide>
            <AddressAutocompleteField
              id="sales-lead-details-address"
              inputRef={addressInputRef}
              name="address_line1"
              value={address}
              onChange={setAddress}
              onAddressSelect={applyAddressSelection}
              inputClassName={leadDetailInputClassName}
              placeholder="Start typing the address"
            />
          </Field>
          <Field label="City">
            <input
              name="city"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              autoComplete="address-level2"
              className={leadDetailInputClassName}
            />
          </Field>
          <Field label="State">
            <input
              name="state"
              value={state}
              onChange={(event) => setState(event.target.value)}
              autoComplete="address-level1"
              className={leadDetailInputClassName}
            />
          </Field>
          <Field label="Material">
            <select
              name="desired_material_type"
              defaultValue={cleanDisplayValue(lead.desired_material_type)}
              className={leadDetailInputClassName}
            >
              <option value="">Select material</option>
              {getSelectOptionsWithCurrent(SALES_MATERIAL_OPTIONS, lead.desired_material_type).map(
                (option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                )
              )}
            </select>
          </Field>
          <InfoBlock label="Salesperson" value={lead.salesperson_name || "--"} />
        </div>
        <Field label="Internal Notes" wide>
          <textarea
            name="notes"
            defaultValue={getVisibleQuoteWorkspaceNotes(lead.notes)}
            rows={4}
            className={`mt-3 ${leadDetailInputClassName}`}
          />
        </Field>
        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Lead Details"}
          </button>
        </div>
      </form>
    </OperationalDrilldownModal>
  );
}
