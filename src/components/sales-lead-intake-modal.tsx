"use client";

import type { FormEvent } from "react";
import AddressAutocompleteField from "@/components/address-autocomplete-field";
import { FeedbackMessage } from "@/components/feedback-state";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import SearchSuggestionInput, { type SearchSuggestion } from "@/components/search-suggestion-input";
import { Field } from "@/components/sales-page-ui";
import type { AddressAutocompleteSelection } from "@/lib/address-autocomplete";
import type { CustomerDuplicateCandidate } from "@/lib/customer-duplicates";
import {
  cleanDisplayValue,
  getCustomerIntakeDetail,
  getSalesAppointmentOptionLabel,
  getSelectOptionsWithCurrent,
  type LeadIntakeMode,
} from "@/lib/sales-page-helpers";
import {
  SALES_APPOINTMENT_TYPES,
  SALES_MATERIAL_OPTIONS,
  type SalesAppointmentType,
  type SalespersonProfile,
} from "@/lib/sales-workspace";

type SalesLeadIntakeModalProps = {
  address: string;
  appointmentStartsAt: string;
  appointmentType: SalesAppointmentType;
  city: string;
  customerDirectory: CustomerDuplicateCandidate[];
  email: string;
  intakeCustomerDropdownCustomers: CustomerDuplicateCandidate[];
  intakeCustomerSuggestions: SearchSuggestion[];
  leadIntakeMessage: string;
  leadIntakeMode: LeadIntakeMode;
  leadName: string;
  leadNotes: string;
  materialType: string;
  phone: string;
  salespeople: SalespersonProfile[];
  savingLead: boolean;
  selectedExistingCustomer: CustomerDuplicateCandidate | null;
  selectedExistingCustomerId: string;
  selectedSalesperson: SalespersonProfile | null | undefined;
  selectedSalespersonId: string;
  state: string;
  userEmail: string;
  onAddressChange: (value: string) => void;
  onApplyExistingCustomer: (customer: CustomerDuplicateCandidate) => void;
  onApplyLeadNotesToFields: (notes: string) => void;
  onAppointmentStartsAtChange: (value: string) => void;
  onAppointmentTypeChange: (value: SalesAppointmentType) => void;
  onCityChange: (value: string) => void;
  onClearExistingCustomer: () => void;
  onClose: () => void;
  onEmailChange: (value: string) => void;
  onLeadNameChange: (value: string) => void;
  onLeadNotesChange: (value: string) => void;
  onMaterialTypeChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onSalespersonChange: (value: string) => void;
  onStateChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onToggleInitialVisit: () => void;
};

export default function SalesLeadIntakeModal({
  address,
  appointmentStartsAt,
  appointmentType,
  city,
  customerDirectory,
  email,
  intakeCustomerDropdownCustomers,
  intakeCustomerSuggestions,
  leadIntakeMessage,
  leadIntakeMode,
  leadName,
  leadNotes,
  materialType,
  phone,
  salespeople,
  savingLead,
  selectedExistingCustomer,
  selectedExistingCustomerId,
  selectedSalesperson,
  selectedSalespersonId,
  state,
  userEmail,
  onAddressChange,
  onApplyExistingCustomer,
  onApplyLeadNotesToFields,
  onAppointmentStartsAtChange,
  onAppointmentTypeChange,
  onCityChange,
  onClearExistingCustomer,
  onClose,
  onEmailChange,
  onLeadNameChange,
  onLeadNotesChange,
  onMaterialTypeChange,
  onPhoneChange,
  onSalespersonChange,
  onStateChange,
  onSubmit,
  onToggleInitialVisit,
}: SalesLeadIntakeModalProps) {
  const isQuoteIntake = leadIntakeMode === "quote";

  function applyCustomerId(customerId: string) {
    if (!customerId) {
      onClearExistingCustomer();
      return;
    }

    const customer = customerDirectory.find((row) => row.id === customerId);
    if (customer) onApplyExistingCustomer(customer);
  }

  function handleLeadNameChange(value: string) {
    onLeadNameChange(value);
    if (selectedExistingCustomer && cleanDisplayValue(value) !== cleanDisplayValue(selectedExistingCustomer.name)) {
      onClearExistingCustomer();
    }
  }

  function applyAddressSelection(selection: AddressAutocompleteSelection) {
    onAddressChange(selection.streetAddress || selection.formattedAddress || selection.label);
    if (selection.city) onCityChange(selection.city);
    if (selection.state) onStateChange(selection.state);
  }

  return (
    <OperationalDrilldownModal
      eyebrow={isQuoteIntake ? "Quote Intake" : "Lead Intake"}
      title={isQuoteIntake ? "New quote" : "New lead"}
      onClose={onClose}
      busy={savingLead}
      maxWidthClassName="max-w-3xl"
      bodyClassName="p-6"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={savingLead}
            className="border border-[var(--line-soft)] bg-white px-5 py-3 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="sales-lead-intake-form"
            disabled={savingLead}
            className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {savingLead ? "Saving..." : isQuoteIntake ? "Save & Start Quote" : "Save Lead"}
          </button>
        </div>
      }
    >
      <form id="sales-lead-intake-form" onSubmit={onSubmit}>
        {leadIntakeMessage ? (
          <FeedbackMessage tone="warning" className="mb-4">
            {leadIntakeMessage}
          </FeedbackMessage>
        ) : null}
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Existing Customer" wide>
            <select
              value={selectedExistingCustomerId}
              onChange={(event) => applyCustomerId(event.target.value)}
              className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
            >
              <option value="">New customer / lead</option>
              {intakeCustomerDropdownCustomers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {cleanDisplayValue(customer.name) || "Unnamed Customer"}{" "}
                  {getCustomerIntakeDetail(customer) ? `- ${getCustomerIntakeDetail(customer)}` : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Customer / Lead" wide>
            <SearchSuggestionInput
              id="sales-lead-customer-search"
              value={leadName}
              onChange={handleLeadNameChange}
              suggestions={intakeCustomerSuggestions}
              placeholder="New lead or existing customer"
              inputClassName="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
              clearLabel="Clear"
              onSelectSuggestion={(suggestion) => {
                const customerId = suggestion.key?.replace(/^customer:/, "") || "";
                applyCustomerId(customerId);
              }}
            />
            {selectedExistingCustomer ? (
              <div className="mt-2 border border-[var(--line-soft)] bg-white px-3 py-2 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-[var(--ink-strong)]">Existing customer linked</span>
                  <span className="ml-2 text-[var(--ink-muted)]">
                    {getCustomerIntakeDetail(selectedExistingCustomer)}
                  </span>
                </div>
              </div>
            ) : null}
          </Field>
          <Field label="Phone">
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(event) => onPhoneChange(event.target.value)}
              className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
            />
          </Field>
          <Field label="Email">
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
            />
          </Field>
          <Field label="Address" wide>
            <AddressAutocompleteField
              id="sales-lead-address"
              value={address}
              onChange={onAddressChange}
              onAddressSelect={applyAddressSelection}
              inputClassName="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
              placeholder="Start typing the address"
            />
          </Field>
          <Field label="City">
            <input
              type="text"
              autoComplete="address-level2"
              value={city}
              onChange={(event) => onCityChange(event.target.value)}
              className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
            />
          </Field>
          <Field label="State">
            <input
              type="text"
              autoComplete="address-level1"
              value={state}
              onChange={(event) => onStateChange(event.target.value)}
              className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
            />
          </Field>
          <Field label="Material">
            <select
              value={materialType}
              onChange={(event) => onMaterialTypeChange(event.target.value)}
              className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
            >
              <option value="">Select material</option>
              {getSelectOptionsWithCurrent(SALES_MATERIAL_OPTIONS, materialType).map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Salesperson">
            <select
              value={selectedSalespersonId}
              onChange={(event) => onSalespersonChange(event.target.value)}
              className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
            >
              {salespeople.length === 0 && <option value="">Current user</option>}
              {salespeople.map((person) => (
                <option key={person.userId} value={person.userId}>
                  {person.displayName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Salesperson Email" wide>
            <input
              value={selectedSalesperson?.email || userEmail}
              readOnly
              className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm text-[var(--ink-muted)] outline-none"
            />
          </Field>
          <Field label="Initial Visit Type">
            <select
              value={appointmentType}
              onChange={(event) => onAppointmentTypeChange(event.target.value as SalesAppointmentType)}
              disabled={!appointmentStartsAt}
              className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {SALES_APPOINTMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {getSalesAppointmentOptionLabel(type)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Initial Visit">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="datetime-local"
                value={appointmentStartsAt}
                onChange={(event) => onAppointmentStartsAtChange(event.target.value)}
                className="min-w-0 flex-1 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
              />
              <button
                type="button"
                onClick={onToggleInitialVisit}
                className="border border-[var(--line-soft)] bg-white px-3 py-3 text-xs font-semibold text-[var(--ink-soft)]"
              >
                {appointmentStartsAt ? "No Initial Visit" : "Add Initial Visit"}
              </button>
            </div>
          </Field>
          <Field label="Notes" wide>
            <textarea
              value={leadNotes}
              onChange={(event) => onLeadNotesChange(event.target.value)}
              rows={3}
              className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
            />
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={() => onApplyLeadNotesToFields(leadNotes)}
                className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
              >
                Fill Empty Fields
              </button>
            </div>
          </Field>
        </div>
      </form>
    </OperationalDrilldownModal>
  );
}
