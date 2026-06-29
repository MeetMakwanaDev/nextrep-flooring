"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import {
  InstallerPayRatesWorkspace,
} from "@/components/installer-pay-rates-page-ui";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import {
  INSTALLER_PAY_RATE_SELECT,
  INSTALLER_PAY_STARTER_RATES,
  normalizeInstallerPayRateKey,
  type InstallerPayRate,
} from "@/lib/installer-pay";
import {
  createBlankRateForm,
  getConfiguredRateKey,
  parseRateInput,
  toRateForm,
  type RateFormState,
} from "@/lib/installer-pay-rates-page-helpers";
import { cleanDisplayValue } from "@/lib/job-workflow";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import {
  portalCanViewOperations,
  portalHasMinRole,
  usePortalIdentity,
} from "@/lib/portal-role";
import { supabase } from "@/lib/supabase";

export default function InstallerPayRatesPage() {
  const portalIdentity = usePortalIdentity();
  const canViewRates = useMemo(
    () => portalCanViewOperations(portalIdentity.role, portalIdentity.roleSource),
    [portalIdentity.role, portalIdentity.roleSource]
  );
  const canManageRates = useMemo(
    () => portalHasMinRole(portalIdentity.role, "admin"),
    [portalIdentity.role]
  );

  const [loading, setLoading] = useState(true);
  const [savingRateId, setSavingRateId] = useState("");
  const [creating, setCreating] = useState(false);
  const [addingStarterRates, setAddingStarterRates] = useState(false);
  const [showInactiveRates, setShowInactiveRates] = useState(false);
  const [message, setMessage] = useState("");
  const [rates, setRates] = useState<InstallerPayRate[]>([]);
  const [rateForms, setRateForms] = useState<Record<string, RateFormState>>({});
  const [newRate, setNewRate] = useState<RateFormState>(() => createBlankRateForm());
  const [rateEditorId, setRateEditorId] = useState("");

  const activeCount = rates.filter((rate) => rate.is_active !== false).length;
  const visibleRates = useMemo(
    () => rates.filter((rate) => showInactiveRates || rate.is_active !== false),
    [rates, showInactiveRates]
  );
  const editingRate = useMemo(
    () => rates.find((rate) => rate.id === rateEditorId) ?? null,
    [rateEditorId, rates]
  );
  const editingRateForm = editingRate ? rateForms[editingRate.id] ?? toRateForm(editingRate) : null;
  const configuredRateKeys = useMemo(
    () =>
      new Set(
        rates.map(getConfiguredRateKey)
      ),
    [rates]
  );
  const missingStarterRates = useMemo(
    () =>
      INSTALLER_PAY_STARTER_RATES.filter(
        (rate) => !configuredRateKeys.has(`${rate.materialKey}:${rate.unit}`)
      ),
    [configuredRateKeys]
  );

  const loadRates = useCallback(async () => {
    if (!canViewRates) return;

    setLoading(true);
    setMessage("");

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("installer_pay_rules")
          .select(INSTALLER_PAY_RATE_SELECT)
          .order("is_active", { ascending: false })
          .order("sort_order", { ascending: true })
          .order("material_label", { ascending: true }),
        "Installer pay rates"
      );

      if (error) {
        throw error;
      }

      const nextRates = (data as InstallerPayRate[]) ?? [];
      setRates(nextRates);
      setRateForms(
        nextRates.reduce<Record<string, RateFormState>>((forms, rate) => {
          forms[rate.id] = toRateForm(rate);
          return forms;
        }, {})
      );
    } catch (error) {
      console.error("Installer pay rates load failed:", error);
      setRates([]);
      setRateForms({});
      setMessage(getPortalAsyncErrorMessage(error, "Installer pay rates could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [canViewRates]);

  useEffect(() => {
    if (!portalIdentity.loading && !portalIdentity.authenticated) {
      window.location.href = "/login";
    }
  }, [portalIdentity.authenticated, portalIdentity.loading]);

  useEffect(() => {
    if (portalIdentity.loading || !portalIdentity.authenticated || !canViewRates) return;
    void loadRates();
  }, [canViewRates, loadRates, portalIdentity.authenticated, portalIdentity.loading]);

  function updateRateForm(rateId: string, patch: Partial<RateFormState>) {
    setRateForms((current) => ({
      ...current,
      [rateId]: {
        ...(current[rateId] ?? createBlankRateForm()),
        ...patch,
      },
    }));
  }

  function getPreparedRatePayload(form: RateFormState) {
    const label = cleanDisplayValue(form.materialLabel);
    const keySource = cleanDisplayValue(form.materialKey) || label;
    const materialKey = normalizeInstallerPayRateKey(keySource);
    const unit = cleanDisplayValue(form.unit).toUpperCase() || "EA";
    const rateAmount = parseRateInput(form.rateAmount);

    if (!label) {
      return { error: "Material label is required." };
    }

    if (Number.isNaN(rateAmount) || rateAmount < 0) {
      return { error: "Rate must be a positive number." };
    }

    return {
      payload: {
        material_key: materialKey,
        material_label: label,
        unit,
        rate_amount: rateAmount,
        notes: cleanDisplayValue(form.notes) || null,
        is_active: form.isActive,
      },
    };
  }

  function openRateEditor(rate: InstallerPayRate) {
    setRateForms((current) => ({
      ...current,
      [rate.id]: current[rate.id] ?? toRateForm(rate),
    }));
    setRateEditorId(rate.id);
    setMessage("");
  }

  async function saveRate(rate: InstallerPayRate) {
    if (!canManageRates) {
      setMessage("Only admins can change installer pay rates.");
      return false;
    }

    const prepared = getPreparedRatePayload(rateForms[rate.id] ?? toRateForm(rate));
    if ("error" in prepared) {
      setMessage(prepared.error ?? "Installer pay rate could not be saved.");
      return false;
    }

    setSavingRateId(rate.id);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("installer_pay_rules").update(prepared.payload).eq("id", rate.id),
        "Save installer pay rate"
      );

      if (error) throw error;

      await loadRates();
      setMessage("Installer pay rate saved.");
      return true;
    } catch (error) {
      console.error("Installer pay rate save failed:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Installer pay rate could not be saved."));
      return false;
    } finally {
      setSavingRateId("");
    }
  }

  async function createRate() {
    if (!canManageRates) {
      setMessage("Only admins can add installer pay rates.");
      return;
    }

    const prepared = getPreparedRatePayload(newRate);
    if ("error" in prepared) {
      setMessage(prepared.error ?? "Installer pay rate could not be added.");
      return;
    }

    setCreating(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("installer_pay_rules").insert({
          ...prepared.payload,
          sort_order: (rates.length + 1) * 10,
        }),
        "Add installer pay rate"
      );

      if (error) throw error;

      setNewRate(createBlankRateForm());
      await loadRates();
      setMessage("Installer pay rate added.");
    } catch (error) {
      console.error("Installer pay rate create failed:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Installer pay rate could not be added."));
    } finally {
      setCreating(false);
    }
  }

  async function addStarterRates() {
    if (!canManageRates) {
      setMessage("Only admins can add starter pay lines.");
      return;
    }

    if (missingStarterRates.length === 0) {
      setMessage("The starter pay line list is already in the rate book.");
      return;
    }

    setAddingStarterRates(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("installer_pay_rules").insert(
          missingStarterRates.map((rate) => ({
            material_key: rate.materialKey,
            material_label: rate.materialLabel,
            unit: rate.unit,
            rate_amount: rate.rateAmount,
            sort_order: rate.sortOrder,
            notes: rate.notes,
            is_active: true,
          }))
        ),
        "Add starter pay lines"
      );

      if (error) throw error;

      await loadRates();
      setMessage("Starter pay lines added. Review and fill payouts as you are ready.");
    } catch (error) {
      console.error("Starter pay line add failed:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Starter pay lines could not be added."));
    } finally {
      setAddingStarterRates(false);
    }
  }

  if (portalIdentity.loading) return <AuthStateScreen state="checking" />;

  if (!portalIdentity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Installer Pay Rates" userEmail={portalIdentity.userEmail}>
      <div className="space-y-6">
        {!canViewRates ? (
          <RestrictedAccessPanel
            role={portalIdentity.role}
            title="Installer pay rates are not available for your role"
            detail="Pay rules stay inside operational portal access."
            actionHref="/installer-pay"
            actionLabel="Back to Installer Pay"
          />
        ) : (
          <InstallerPayRatesWorkspace
            activeCount={activeCount}
            addingStarterRates={addingStarterRates}
            canManageRates={canManageRates}
            creating={creating}
            editingRate={editingRate}
            editingRateForm={editingRateForm}
            loading={loading}
            message={message}
            missingStarterRatesCount={missingStarterRates.length}
            newRate={newRate}
            rateForms={rateForms}
            ratesCount={rates.length}
            savingEditor={Boolean(editingRate && savingRateId === editingRate.id)}
            showInactiveRates={showInactiveRates}
            visibleRates={visibleRates}
            onAddStarterRates={() => void addStarterRates()}
            onCloseEditor={() => setRateEditorId("")}
            onCreateRate={() => void createRate()}
            onNewRateChange={(patch) => setNewRate((current) => ({ ...current, ...patch }))}
            onOpenRateEditor={openRateEditor}
            onRefresh={() => void loadRates()}
            onSaveEditor={async () => {
              if (!editingRate) return;
              const saved = await saveRate(editingRate);
              if (saved) setRateEditorId("");
            }}
            onShowInactiveRatesChange={setShowInactiveRates}
            onUpdateEditingRateForm={(patch) => {
              if (editingRate) updateRateForm(editingRate.id, patch);
            }}
          />
        )}
      </div>
    </AppShell>
  );
}
