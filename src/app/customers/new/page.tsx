"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import { NewCustomerWorkspace } from "@/components/new-customer-page-ui";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import {
  getCustomerDuplicateMatches,
  hasHighConfidenceCustomerDuplicate,
  type CustomerDuplicateCandidate,
} from "@/lib/customer-duplicates";
import { isMissingRelationError } from "@/lib/customer-financials";
import {
  buildPrimaryCustomerAddressPayload,
  buildPrimaryCustomerContactPayload,
} from "@/lib/customer-profile-model";
import {
  getOptionalEmailError,
  getRequiredPhoneError,
} from "@/lib/contact-fields";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { portalCanWork, usePortalIdentity } from "@/lib/portal-role";
import { supabase } from "@/lib/supabase";

export default function NewCustomerPage() {
  const router = useRouter();

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const [name, setName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [existingCustomers, setExistingCustomers] = useState<CustomerDuplicateCandidate[]>([]);
  const [duplicateReviewedFor, setDuplicateReviewedFor] = useState("");
  const portalIdentity = usePortalIdentity();
  const canWork = portalCanWork(portalIdentity.role, portalIdentity.roleSource);

  useEffect(() => {
    if (!portalIdentity.loading && !portalIdentity.authenticated) {
      router.push("/login");
    }
  }, [portalIdentity.authenticated, portalIdentity.loading, router]);

  useEffect(() => {
    if (portalIdentity.loading || !portalIdentity.authenticated || !canWork) return;

    async function loadExistingCustomers() {
      try {
        const { data, error } = await withPortalDataTimeout(
          supabase
            .from("customers")
            .select("id, name, phone, email, address, city, state, created_at")
            .order("created_at", { ascending: false })
            .limit(5000),
          "Customer duplicate check"
        );

        if (error) {
          console.warn("Customer duplicate check load error:", error);
          setExistingCustomers([]);
          return;
        }

        setExistingCustomers((data as CustomerDuplicateCandidate[] | null) ?? []);
      } catch (error) {
        console.warn("Customer duplicate check load failure:", error);
        setExistingCustomers([]);
      }
    }

    void loadExistingCustomers();
  }, [canWork, portalIdentity.authenticated, portalIdentity.loading]);

  const duplicateMatches = useMemo(
    () =>
      getCustomerDuplicateMatches(
        {
          name,
          phone,
          email,
          address,
          city,
          state,
        },
        existingCustomers
      ),
    [address, city, email, existingCustomers, name, phone, state]
  );
  const needsDuplicateOverride = hasHighConfidenceCustomerDuplicate(duplicateMatches);
  const duplicateReviewKey = useMemo(
    () => [name.trim(), phone.trim(), email.trim(), address.trim(), city.trim(), state.trim(), duplicateMatches.map((match) => match.customer.id).join(",")].join("|"),
    [address, city, duplicateMatches, email, name, phone, state]
  );
  const duplicateReviewed = duplicateReviewedFor === duplicateReviewKey;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canWork) {
      setMessage("Read-only access cannot create customers.");
      return;
    }

    if (!name.trim()) {
      setMessage("Customer name is required.");
      return;
    }

    const phoneError = getRequiredPhoneError(phone, "Customer phone");
    if (phoneError) {
      setMessage(phoneError);
      return;
    }

    const emailError = getOptionalEmailError(email, "Customer email");
    if (emailError) {
      setMessage(emailError);
      return;
    }

    if (!address.trim()) {
      setMessage("Customer address is required.");
      return;
    }

    if (needsDuplicateOverride && !duplicateReviewed) {
      setMessage("Review the possible existing customer before creating a separate profile.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("customers")
          .insert({
            name: name.trim(),
            phone: phone.trim(),
            email: email.trim() || null,
            address: address.trim(),
            city: city.trim() || null,
            state: state.trim() || null,
          })
          .select("id")
          .single(),
        "Customer create"
      );

      if (error) {
        console.error("Customer create error:", error);
        setMessage(error.message);
        return;
      }

      const contactPayload = buildPrimaryCustomerContactPayload({ contactName, email, phone });
      const { error: contactError } = await withPortalDataTimeout(
        supabase.from("customer_contacts").insert({
          customer_id: data.id,
          ...contactPayload,
        }),
        "Customer primary contact create"
      );

      if (contactError && !isMissingRelationError(contactError, "customer_contacts")) {
        console.warn("Customer primary contact create error:", contactError.message);
      }

      const addressPayload = buildPrimaryCustomerAddressPayload({ address, city, state });
      const { error: addressError } = await withPortalDataTimeout(
        supabase.from("customer_addresses").insert({
          customer_id: data.id,
          ...addressPayload,
        }),
        "Customer primary address create"
      );

      if (addressError && !isMissingRelationError(addressError, "customer_addresses")) {
        console.warn("Customer primary address create error:", addressError.message);
      }

      router.push(`/customers/${data.id}`);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Customer could not be created."));
    } finally {
      setSaving(false);
    }
  }

  if (portalIdentity.loading) {
    return <AuthStateScreen state="checking" />;
  }

  if (!portalIdentity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="New Customer" userEmail={portalIdentity.userEmail}>
      <div className="mx-auto max-w-4xl space-y-5">
        {!canWork ? (
          <RestrictedAccessPanel
            role={portalIdentity.role}
            title="Customer creation is not available for your role"
            detail="Customer records are created by operational staff or through the Sales workspace."
          />
        ) : (
          <>
            <NewCustomerWorkspace
              name={name}
              contactName={contactName}
              phone={phone}
              email={email}
              address={address}
              city={city}
              state={state}
              saving={saving}
              message={message}
              duplicateMatches={duplicateMatches}
              needsDuplicateOverride={needsDuplicateOverride}
              duplicateReviewed={duplicateReviewed}
              onSubmit={handleSubmit}
              onNameChange={setName}
              onContactNameChange={setContactName}
              onPhoneChange={setPhone}
              onEmailChange={setEmail}
              onAddressChange={setAddress}
              onCityChange={setCity}
              onStateChange={setState}
              onDuplicateReviewedChange={(reviewed) => setDuplicateReviewedFor(reviewed ? duplicateReviewKey : "")}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
