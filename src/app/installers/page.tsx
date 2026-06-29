"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import {
  INSTALLER_SEARCH_SUGGESTION_LIMIT,
  InstallerDirectorySection,
  cleanInstallerDisplayValue,
  getInstallerProfileCompleteness,
  type InstallerDirectoryFilter,
  type InstallerDirectoryRow,
} from "@/components/installers-page-ui";
import type { QueueFilterStripItem } from "@/components/queue-filter-strip";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import { getDisplayPhone } from "@/lib/contact-fields";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { portalCanViewOperations, usePortalIdentity } from "@/lib/portal-role";
import { supabase } from "@/lib/supabase";

export default function InstallersPage() {
  const router = useRouter();
  const identity = usePortalIdentity();

  const [installers, setInstallers] = useState<InstallerDirectoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [directoryFilter, setDirectoryFilter] = useState<InstallerDirectoryFilter>("all");
  const canViewInstallers = portalCanViewOperations(identity.role, identity.roleSource);

  async function loadInstallers() {
    setLoading(true);
    setMessage("");

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase.from("installers").select("*").order("name", { ascending: true }),
        "Installer directory"
      );

      if (error) {
        setInstallers([]);
        setMessage(error.message || "Installers could not be loaded.");
      } else {
        setInstallers((data as InstallerDirectoryRow[]) ?? []);
      }
    } catch (error) {
      console.error("Installer directory load failure:", error);
      setInstallers([]);
      setMessage(getPortalAsyncErrorMessage(error, "Installers could not be loaded."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!identity.loading && !identity.authenticated) {
      router.push("/login");
    }
  }, [identity.authenticated, identity.loading, router]);

  useEffect(() => {
    if (identity.loading || !identity.authenticated || !canViewInstallers) {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void loadInstallers();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [canViewInstallers, identity.authenticated, identity.loading]);

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim();

    return installers.filter((installer) => {
      const completeness = getInstallerProfileCompleteness(installer);
      const matchesFilter =
        directoryFilter === "all" ||
        (directoryFilter === "missing_contact" && !completeness.hasContact) ||
        (directoryFilter === "missing_company" && !completeness.hasCompany) ||
        (directoryFilter === "missing_phone" && !completeness.hasPhone) ||
        (directoryFilter === "missing_email" && !completeness.hasEmail);

      if (!matchesFilter) return false;
      if (!term) return true;

      return [installer.name, installer.company, installer.phone, installer.email, installer.notes]
        .some((value) => (value ?? "").toLowerCase().includes(term));
    });
  }, [directoryFilter, installers, search]);

  const directorySummary = useMemo(() => {
    return installers.reduce(
      (summary, installer) => {
        const completeness = getInstallerProfileCompleteness(installer);
        summary.total += 1;
        if (!completeness.hasContact) summary.missingContact += 1;
        if (!completeness.hasCompany) summary.missingCompany += 1;
        if (!completeness.hasPhone) summary.missingPhone += 1;
        if (!completeness.hasEmail) summary.missingEmail += 1;
        return summary;
      },
      {
        total: 0,
        missingContact: 0,
        missingCompany: 0,
        missingPhone: 0,
        missingEmail: 0,
      }
    );
  }, [installers]);

  const filterCards: Array<{
    label: string;
    value: number;
    detail: string;
    filter: InstallerDirectoryFilter;
  }> = [
    {
      label: "All Crews",
      value: directorySummary.total,
      detail: "Directory",
      filter: "all",
    },
    {
      label: "Needs Contact",
      value: directorySummary.missingContact,
      detail: "No phone or email",
      filter: "missing_contact",
    },
    {
      label: "Missing Company",
      value: directorySummary.missingCompany,
      detail: "Profile cleanup",
      filter: "missing_company",
    },
    {
      label: "Phone Cleanup",
      value: directorySummary.missingPhone,
      detail: "Review phone fields",
      filter: "missing_phone",
    },
    {
      label: "Missing Email",
      value: directorySummary.missingEmail,
      detail: "Document send",
      filter: "missing_email",
    },
  ];
  const installerFilterItems: QueueFilterStripItem[] = filterCards
    .filter((card) => loading || card.filter === "all" || card.value > 0 || directoryFilter === card.filter)
    .map((card) => ({
      id: card.filter,
      label: card.label,
      value: loading ? "--" : card.value,
      active: directoryFilter === card.filter,
      title: card.detail,
      onClick: () => setDirectoryFilter(card.filter),
    }));

  const installerSearchSuggestions = useMemo(() => {
    const term = search.toLowerCase().trim();
    const suggestions = new Map<string, {
      value: string;
      category: string;
      detail: string;
      priority: number;
    }>();

    function addSuggestion(
      value: string | null | undefined,
      category: string,
      installer: InstallerDirectoryRow,
      priority: number
    ) {
      const cleaned = cleanInstallerDisplayValue(value);
      if (!cleaned) return;

      const detail = [
        category === "Installer"
          ? cleanInstallerDisplayValue(installer.company)
          : cleanInstallerDisplayValue(installer.name),
        getDisplayPhone(installer.phone),
        cleanInstallerDisplayValue(installer.email),
      ]
        .filter(Boolean)
        .join(" / ");
      const key = `${category}:${cleaned}`.toLowerCase();
      if (!suggestions.has(key)) {
        suggestions.set(key, { value: cleaned, category, detail, priority });
      }
    }

    installers.forEach((installer) => {
      addSuggestion(installer.name, "Installer", installer, 0);
      addSuggestion(installer.company, "Company", installer, 1);
      addSuggestion(getDisplayPhone(installer.phone), "Phone", installer, 2);
      addSuggestion(installer.email, "Email", installer, 3);
    });

    return Array.from(suggestions.values())
      .filter((suggestion) => {
        if (!term) return true;
        return `${suggestion.value} ${suggestion.category} ${suggestion.detail}`.toLowerCase().includes(term);
      })
      .sort((left, right) => {
        const leftValue = left.value.toLowerCase();
        const rightValue = right.value.toLowerCase();
        const leftStarts = term && leftValue.startsWith(term) ? 0 : 1;
        const rightStarts = term && rightValue.startsWith(term) ? 0 : 1;
        return leftStarts - rightStarts || left.priority - right.priority || left.value.localeCompare(right.value);
      })
      .slice(0, INSTALLER_SEARCH_SUGGESTION_LIMIT);
  }, [installers, search]);

  if (identity.loading) return <AuthStateScreen state="checking" />;

  if (!identity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Installers" userEmail={identity.userEmail}>
      <div className="space-y-4">
        {!canViewInstallers ? (
          <RestrictedAccessPanel
            role={identity.role}
            title="Installer directory is not available for your role"
            detail="Use the workspace areas available from the sidebar for this account."
          />
        ) : (
          <>
            <InstallerDirectorySection
              message={message}
              loading={loading}
              installers={installers}
              filtered={filtered}
              search={search}
              onSearchChange={setSearch}
              suggestions={installerSearchSuggestions}
              filterItems={installerFilterItems}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
