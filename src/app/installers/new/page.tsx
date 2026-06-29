"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import { NewInstallerWorkspace } from "@/components/new-installer-page-ui";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import { getOptionalEmailError, getOptionalPhoneError } from "@/lib/contact-fields";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { portalCanWork, usePortalIdentity } from "@/lib/portal-role";
import { supabase } from "@/lib/supabase";

function cleanDisplayValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  if (!trimmed) return "";
  if (trimmed.toLowerCase() === "edit") return "";
  return trimmed;
}

export default function NewInstallerPage() {
  const router = useRouter();

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const portalIdentity = usePortalIdentity();
  const canWork = portalCanWork(portalIdentity.role, portalIdentity.roleSource);

  useEffect(() => {
    if (!portalIdentity.loading && !portalIdentity.authenticated) {
      router.push("/login");
    }
  }, [portalIdentity.authenticated, portalIdentity.loading, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canWork) {
      setMessage("Read-only access cannot create installers.");
      return;
    }
    setSaving(true);
    setMessage("");

    const cleanedName = cleanDisplayValue(name);
    const cleanedCompany = cleanDisplayValue(company);
    const cleanedPhone = cleanDisplayValue(phone);
    const cleanedEmail = cleanDisplayValue(email);
    const cleanedNotes = cleanDisplayValue(notes);

    if (!cleanedName) {
      setMessage("Installer name is required.");
      setSaving(false);
      return;
    }

    const phoneError = getOptionalPhoneError(cleanedPhone, "Installer phone");
    if (phoneError) {
      setMessage(phoneError);
      setSaving(false);
      return;
    }

    const emailError = getOptionalEmailError(cleanedEmail, "Installer email");
    if (emailError) {
      setMessage(emailError);
      setSaving(false);
      return;
    }

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("installers")
          .insert([
            {
              name: cleanedName || null,
              company: cleanedCompany || null,
              phone: cleanedPhone || null,
              email: cleanedEmail || null,
              notes: cleanedNotes || null,
            },
          ])
          .select()
          .single(),
        "Create installer profile"
      );

      if (error) {
        throw error;
      }

      if (!data?.id) {
        throw new Error("Installer was created, but the new profile could not be opened.");
      }

      router.push(`/installers/${data.id}`);
    } catch (error) {
      console.error("Installer create failed:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Installer could not be created."));
    } finally {
      setSaving(false);
    }
  }

  if (portalIdentity.loading) {
    return <AuthStateScreen state="checking" />;
  }

  if (!portalIdentity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Add Installer" userEmail={portalIdentity.userEmail}>
      <div className="mx-auto max-w-4xl space-y-5">
        {!canWork ? (
          <RestrictedAccessPanel
            role={portalIdentity.role}
            title="Installer creation is not available for your role"
            detail="Installer profile changes are limited to operational staff and admins."
          />
        ) : (
          <>
            <NewInstallerWorkspace
              name={name}
              company={company}
              phone={phone}
              email={email}
              notes={notes}
              saving={saving}
              message={message}
              onSubmit={handleSubmit}
              onNameChange={setName}
              onCompanyChange={setCompany}
              onPhoneChange={setPhone}
              onEmailChange={setEmail}
              onNotesChange={setNotes}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
