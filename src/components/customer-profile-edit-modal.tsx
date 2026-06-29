import type { ReactNode, RefObject } from "react";
import AddressAutocompleteField from "@/components/address-autocomplete-field";
import ConfirmationModal from "@/components/confirmation-modal";
import type { AddressAutocompleteSelection } from "@/lib/address-autocomplete";
import { getPhoneFieldIssue } from "@/lib/contact-fields";
import { formatPaymentTermsLabel } from "@/lib/invoice-terms";

const customerDetailControlClassName =
  "w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)]";

function CustomerField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
        {label}
      </div>
      {children}
    </label>
  );
}

export function CustomerProfileEditModal({
  name,
  contactName,
  phone,
  email,
  address,
  city,
  state,
  notes,
  paymentTermsDays,
  saving,
  nameRef,
  contactNameRef,
  phoneRef,
  emailRef,
  addressRef,
  notesRef,
  onNameChange,
  onContactNameChange,
  onPhoneChange,
  onEmailChange,
  onAddressChange,
  onCityChange,
  onStateChange,
  onNotesChange,
  onPaymentTermsDaysChange,
  onCancel,
  onSave,
}: {
  name: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  notes: string;
  paymentTermsDays: string;
  saving: boolean;
  nameRef: RefObject<HTMLInputElement | null>;
  contactNameRef: RefObject<HTMLInputElement | null>;
  phoneRef: RefObject<HTMLInputElement | null>;
  emailRef: RefObject<HTMLInputElement | null>;
  addressRef: RefObject<HTMLTextAreaElement | null>;
  notesRef: RefObject<HTMLTextAreaElement | null>;
  onNameChange: (value: string) => void;
  onContactNameChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onAddressChange: (value: string) => void;
  onCityChange: (value: string) => void;
  onStateChange: (value: string) => void;
  onNotesChange: (value: string) => void;
  onPaymentTermsDaysChange: (value: string) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  function applyAddressSelection(selection: AddressAutocompleteSelection) {
    onAddressChange(selection.streetAddress || selection.formattedAddress || selection.label);
    if (selection.city) onCityChange(selection.city);
    if (selection.state) onStateChange(selection.state);
  }

  return (
    <ConfirmationModal
      title="Edit Customer Profile"
      body={
        <div className="grid gap-4 lg:grid-cols-2">
          <CustomerField label="Customer / Account Name">
            <input
              ref={nameRef}
              type="text"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              className={customerDetailControlClassName}
              placeholder="Customer name"
              required
            />
          </CustomerField>

          <CustomerField label="Primary Contact">
            <input
              ref={contactNameRef}
              type="text"
              value={contactName}
              onChange={(e) => onContactNameChange(e.target.value)}
              className={customerDetailControlClassName}
              placeholder="Contact person"
            />
          </CustomerField>

          <CustomerField label="Phone">
            <input
              ref={phoneRef}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => onPhoneChange(e.target.value)}
              className={customerDetailControlClassName}
              placeholder="Customer phone"
              required
            />
            {getPhoneFieldIssue(phone) ? (
              <div className="mt-2 text-xs font-semibold text-[var(--ink-soft)]">
                {getPhoneFieldIssue(phone)}
              </div>
            ) : null}
          </CustomerField>

          <CustomerField label="Email">
            <input
              ref={emailRef}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              className={customerDetailControlClassName}
              placeholder="Customer email"
            />
          </CustomerField>

          <div className="lg:col-span-2">
            <CustomerField label="Address">
              <AddressAutocompleteField
                id="customer-profile-address"
                inputRef={addressRef}
                value={address}
                onChange={onAddressChange}
                onAddressSelect={applyAddressSelection}
                rows={2}
                multiline
                inputClassName={customerDetailControlClassName}
                placeholder="Start typing the address"
                required
              />
            </CustomerField>
          </div>

          <CustomerField label="City">
            <input
              type="text"
              value={city}
              onChange={(e) => onCityChange(e.target.value)}
              autoComplete="address-level2"
              className={customerDetailControlClassName}
              placeholder="City"
            />
          </CustomerField>

          <CustomerField label="State">
            <input
              type="text"
              value={state}
              onChange={(e) => onStateChange(e.target.value)}
              autoComplete="address-level1"
              className={customerDetailControlClassName}
              placeholder="State"
            />
          </CustomerField>

          <CustomerField label="Payment Terms">
            <input
              type="number"
              min={0}
              max={365}
              step={1}
              inputMode="numeric"
              value={paymentTermsDays}
              onChange={(e) => onPaymentTermsDaysChange(e.target.value)}
              className={customerDetailControlClassName}
              placeholder="0"
            />
            <div className="mt-2 text-xs font-semibold text-[var(--ink-soft)]">
              {formatPaymentTermsLabel(paymentTermsDays)}
            </div>
          </CustomerField>

          <CustomerField label="Notes">
            <textarea
              ref={notesRef}
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              rows={3}
              className={customerDetailControlClassName}
              placeholder="Customer preferences, billing notes, access notes, or office context"
            />
          </CustomerField>
        </div>
      }
      confirmLabel="Save Profile"
      busyLabel="Saving..."
      busy={saving}
      tone="primary"
      onCancel={onCancel}
      onConfirm={onSave}
    />
  );
}
