import {
  getOptionalEmailError,
  getRequiredPhoneError,
  removeCustomerNoteContactLine,
} from "@/lib/contact-fields";
import { normalizePaymentTermsDays } from "@/lib/invoice-terms";

function cleanProfileValue(value: string | null | undefined) {
  return (value || "").replace(/\s+/g, " ").trim();
}

export type PrimaryCustomerContactPayload = {
  email: string | null;
  full_name: string | null;
  is_primary: true;
  phone: string | null;
  role_label: string;
};

export type PrimaryCustomerAddressPayload = {
  address_line_1: string;
  address_line_2: string | null;
  address_type: string;
  city: string | null;
  is_primary: true;
  postal_code: string | null;
  state: string | null;
};

export type CustomerProfileSaveModel =
  | {
      ok: true;
      addressPayload: PrimaryCustomerAddressPayload;
      contactPayload: PrimaryCustomerContactPayload;
      customerPayload: {
        name: string;
        phone: string;
        email: string | null;
        address: string;
        city: string | null;
        state: string | null;
        notes: string | null;
        payment_terms_days: number;
      };
    }
  | {
      ok: false;
      error: string;
    };

export function buildPrimaryCustomerContactPayload({
  contactName,
  email,
  phone,
  roleLabel,
}: {
  contactName: string;
  email: string;
  phone: string;
  roleLabel?: string | null;
}): PrimaryCustomerContactPayload {
  return {
    email: cleanProfileValue(email) || null,
    full_name: cleanProfileValue(contactName) || null,
    is_primary: true,
    phone: cleanProfileValue(phone) || null,
    role_label: cleanProfileValue(roleLabel) || "Primary Contact",
  };
}

export function buildPrimaryCustomerAddressPayload({
  address,
  addressType,
  city,
  state,
}: {
  address: string;
  addressType?: string | null;
  city: string;
  state: string;
}): PrimaryCustomerAddressPayload {
  return {
    address_line_1: cleanProfileValue(address),
    address_line_2: null,
    address_type: cleanProfileValue(addressType) || "billing",
    city: cleanProfileValue(city) || null,
    is_primary: true,
    postal_code: null,
    state: cleanProfileValue(state) || null,
  };
}

export function buildCustomerProfileSaveModel({
  address,
  addressType,
  city,
  contactName,
  customerNotes,
  email,
  name,
  phone,
  paymentTermsDays,
  roleLabel,
  state,
}: {
  address: string;
  addressType?: string | null;
  city: string;
  contactName: string;
  customerNotes: string;
  email: string;
  name: string;
  phone: string;
  paymentTermsDays?: number | string | null;
  roleLabel?: string | null;
  state: string;
}): CustomerProfileSaveModel {
  const cleanedName = cleanProfileValue(name);
  const cleanedContactName = cleanProfileValue(contactName);
  const cleanedPhone = cleanProfileValue(phone);
  const cleanedEmail = cleanProfileValue(email);
  const cleanedAddress = cleanProfileValue(address);
  const cleanedCity = cleanProfileValue(city);
  const cleanedState = cleanProfileValue(state);
  const cleanedNotes = cleanedContactName
    ? removeCustomerNoteContactLine(customerNotes)
    : cleanProfileValue(customerNotes);

  if (!cleanedName) return { ok: false, error: "Customer name is required." };

  const phoneError = getRequiredPhoneError(cleanedPhone, "Customer phone");
  if (phoneError) return { ok: false, error: phoneError };

  const emailError = getOptionalEmailError(cleanedEmail, "Customer email");
  if (emailError) return { ok: false, error: emailError };

  if (!cleanedAddress) return { ok: false, error: "Customer address is required." };

  return {
    ok: true,
    addressPayload: buildPrimaryCustomerAddressPayload({
      address: cleanedAddress,
      addressType,
      city: cleanedCity,
      state: cleanedState,
    }),
    contactPayload: buildPrimaryCustomerContactPayload({
      contactName: cleanedContactName,
      email: cleanedEmail,
      phone: cleanedPhone,
      roleLabel,
    }),
    customerPayload: {
      name: cleanedName,
      phone: cleanedPhone,
      email: cleanedEmail || null,
      address: cleanedAddress,
      city: cleanedCity || null,
      state: cleanedState || null,
      notes: cleanedNotes || null,
      payment_terms_days: normalizePaymentTermsDays(paymentTermsDays),
    },
  };
}
