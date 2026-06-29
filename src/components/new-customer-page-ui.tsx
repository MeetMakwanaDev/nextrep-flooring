"use client";

import Link from "next/link";
import type { FormEventHandler } from "react";
import AddressAutocompleteField from "@/components/address-autocomplete-field";
import { FeedbackMessage } from "@/components/feedback-state";
import {
  FieldLabel,
  fieldControlClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/form-ui";
import { getDisplayPhone, getPhoneFieldIssue } from "@/lib/contact-fields";
import type { AddressAutocompleteSelection } from "@/lib/address-autocomplete";
import type { CustomerDuplicateMatch } from "@/lib/customer-duplicates";

type NewCustomerFormProps = {
  name: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  saving: boolean;
  message: string;
  duplicateMatches: CustomerDuplicateMatch[];
  needsDuplicateOverride: boolean;
  duplicateReviewed: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onNameChange: (value: string) => void;
  onContactNameChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onAddressChange: (value: string) => void;
  onCityChange: (value: string) => void;
  onStateChange: (value: string) => void;
  onDuplicateReviewedChange: (reviewed: boolean) => void;
};

export function NewCustomerWorkspace({
  name,
  contactName,
  phone,
  email,
  address,
  city,
  state,
  saving,
  message,
  duplicateMatches,
  needsDuplicateOverride,
  duplicateReviewed,
  onSubmit,
  onNameChange,
  onContactNameChange,
  onPhoneChange,
  onEmailChange,
  onAddressChange,
  onCityChange,
  onStateChange,
  onDuplicateReviewedChange,
}: NewCustomerFormProps) {
  function applyAddressSelection(selection: AddressAutocompleteSelection) {
    onAddressChange(selection.streetAddress || selection.formattedAddress || selection.label);
    if (selection.city) onCityChange(selection.city);
    if (selection.state) onStateChange(selection.state);
  }

  return (
    <>
      <section className="panel-section p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Customer Intake
            </div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
              Create Customer
            </h2>
          </div>

          <Link href="/customers" className={secondaryButtonClassName}>
            Back to Customers
          </Link>
        </div>
      </section>

      <form onSubmit={onSubmit} className="panel-section p-5">
        <fieldset className="grid gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <FieldLabel>Customer / Account Name</FieldLabel>
            <input
              type="text"
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              className={fieldControlClassName}
              placeholder="Customer name"
              required
            />
          </div>

          <div>
            <FieldLabel optional>Primary Contact</FieldLabel>
            <input
              type="text"
              value={contactName}
              onChange={(event) => onContactNameChange(event.target.value)}
              className={fieldControlClassName}
              placeholder="Contact person"
            />
          </div>

          <div>
            <FieldLabel>Phone</FieldLabel>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(event) => onPhoneChange(event.target.value)}
              className={fieldControlClassName}
              placeholder="Customer phone"
              required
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
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              className={fieldControlClassName}
              placeholder="Customer email"
            />
          </div>

          <div className="md:col-span-2">
            <FieldLabel>Address</FieldLabel>
            <AddressAutocompleteField
              id="new-customer-address"
              value={address}
              onChange={onAddressChange}
              onAddressSelect={applyAddressSelection}
              inputClassName={fieldControlClassName}
              rows={3}
              multiline
              placeholder="Start typing the address"
              required
            />
          </div>

          <div>
            <FieldLabel optional>City</FieldLabel>
            <input
              type="text"
              value={city}
              onChange={(event) => onCityChange(event.target.value)}
              autoComplete="address-level2"
              className={fieldControlClassName}
              placeholder="City"
            />
          </div>

          <div>
            <FieldLabel optional>State</FieldLabel>
            <input
              type="text"
              value={state}
              onChange={(event) => onStateChange(event.target.value)}
              autoComplete="address-level1"
              className={fieldControlClassName}
              placeholder="State"
            />
          </div>
        </fieldset>

        {duplicateMatches.length > 0 ? (
          <DuplicateCustomerPanel
            matches={duplicateMatches}
            needsOverride={needsDuplicateOverride}
            reviewed={duplicateReviewed}
            onReviewedChange={onDuplicateReviewedChange}
          />
        ) : null}

        {message ? (
          <div className="mt-5">
            <FeedbackMessage tone="danger">{message}</FeedbackMessage>
          </div>
        ) : null}

        <div className="mt-6 flex justify-end">
          <button type="submit" disabled={saving} className={primaryButtonClassName}>
            {saving ? "Saving..." : "Create Customer"}
          </button>
        </div>
      </form>
    </>
  );
}

function DuplicateCustomerPanel({
  matches,
  needsOverride,
  reviewed,
  onReviewedChange,
}: {
  matches: CustomerDuplicateMatch[];
  needsOverride: boolean;
  reviewed: boolean;
  onReviewedChange: (reviewed: boolean) => void;
}) {
  return (
    <section className="mt-5 border border-slate-200 bg-slate-50 p-4 text-sm text-slate-900">
      <div className="font-semibold">Possible existing customer</div>
      <div className="mt-1 text-slate-800">
        Open the match first if this is the same person. Create a new profile only when it is truly separate.
      </div>
      <div className="mt-3 grid gap-2">
        {matches.map((match) => (
          <div
            key={match.customer.id}
            className="flex flex-col gap-2 border border-slate-200 bg-white/70 p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <div className="font-semibold text-[var(--ink-strong)]">
                {match.customer.name || "Unnamed Customer"}
              </div>
              <div className="mt-1 text-xs text-slate-800">
                {[getDisplayPhone(match.customer.phone), match.customer.email, match.customer.address]
                  .filter(Boolean)
                  .join(" / ") || "No contact detail"}
              </div>
              <div className="mt-1 text-xs uppercase tracking-[0.12em] text-slate-700">
                {match.reasons.join(", ")}
              </div>
            </div>
            <Link
              href={`/customers/${match.customer.id}`}
              className="w-fit border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:border-slate-500"
            >
              Open Customer
            </Link>
          </div>
        ))}
      </div>
      {needsOverride ? (
        <label className="mt-4 flex items-start gap-3 border border-slate-300 bg-white/70 p-3">
          <input
            type="checkbox"
            checked={reviewed}
            onChange={(event) => onReviewedChange(event.target.checked)}
            className="mt-1"
          />
          <span>I checked the possible match and this should be a separate customer.</span>
        </label>
      ) : null}
    </section>
  );
}
