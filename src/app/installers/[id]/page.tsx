"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import { EmptyPanel, FeedbackMessage, LoadingPanel } from "@/components/feedback-state";
import {
  InstallerDeleteModal,
  InstallerDocumentDeleteModal,
  InstallerReopenWeekModal,
} from "@/components/installer-confirmation-modals";
import {
  InstallerDetailCard,
  InstallerDocumentsPanel,
  InstallerField as Field,
  InstallerPerformanceMetric,
  InstallerProfilePhotoPreview,
  InstallerSectionPill,
  getProfileFieldClass,
} from "@/components/installer-detail-ui";
import InstallerFinancialsPanel from "@/components/installer-financials-panel";
import InstallerLinkedWorkModal from "@/components/installer-linked-work-modal";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import { isMissingRelationError } from "@/lib/customer-financials";
import {
  buildStorageFileName,
  sanitizeStorageSegment,
  validateDocumentUpload,
} from "@/lib/document-upload-policy";
import {
  cleanDisplayValue,
  getVisibleWorkspaceNote,
  isJobOpen,
} from "@/lib/job-workflow";
import {
  getDisplayPhone,
} from "@/lib/contact-fields";
import {
  PROFILE_PHOTO_PREFIX,
  REQUIRED_INSTALLER_DOCUMENT_TYPES,
  type Installer,
  type InstallerDocument,
  type InstallerLinkedJob,
  type InstallerPayReview,
  type InstallerPayWeekSummary,
  type InstallerProfileFocus,
  type InstallerProfileTab,
  type LinkedWorkFilter,
  buildInstallerDocumentStatusRows,
  buildInstallerPayWeekPrintHtml,
  buildInstallerProfileSaveModel,
  buildInstallerSetupRows,
  buildInstallerWorkloadRows,
  formatInstallerPayMoney,
  formatLinkedJobDate,
  getInstallerLinkedJobStats,
  getInstallerLinkedWorkOrderNumber,
  isInstallerDocumentType,
  isMissingInstallerPayLineColumns,
  isInstallerProfileFocus,
  isInstallerProfileTab,
  parseInstallerDocumentType,
  parseLinkedWorkFilter,
  summarizeInstallerPayReviews,
} from "@/lib/installer-detail-page-helpers";
import {
  INSTALLER_PAY_STATUS,
  formatWeekEndingReference,
} from "@/lib/installer-pay";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { printHtmlDocument } from "@/lib/print-html-document";
import { portalCanDelete, portalCanViewOperations, portalCanWork, usePortalIdentity } from "@/lib/portal-role";
import { supabase } from "@/lib/supabase";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";

export default function InstallerDetailPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const params = useParams();
  const installerId = params.id as string;
  const installerBasePath = `/installers/${encodeURIComponent(installerId)}`;
  const requestedTabParam = searchParams.get("tab");
  const requestedProfileFocus = searchParams.get("focus");
  const requestedInstallerProfileFocus = isInstallerProfileFocus(requestedProfileFocus)
    ? requestedProfileFocus
    : undefined;
  const requestedDocumentTypeParam = searchParams.get("documentType");
  const requestedDocumentType = isInstallerDocumentType(requestedDocumentTypeParam)
    ? requestedDocumentTypeParam
    : undefined;
  const requestedSection = searchParams.get("section");
  const requestedLinkedWorkParam = searchParams.get("work");
  const requestedLinkedWorkFilter = parseLinkedWorkFilter(requestedLinkedWorkParam);
  const activeTab: InstallerProfileTab =
    requestedDocumentType || requestedSection === "documents"
      ? "documents"
      : requestedSection === "financials"
        ? "financials"
        : isInstallerProfileTab(requestedTabParam)
          ? requestedTabParam
          : "profile";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingInstaller, setDeletingInstaller] = useState(false);
  const [deleteInstallerModalOpen, setDeleteInstallerModalOpen] = useState(false);
  const [deleteInstallerConfirmText, setDeleteInstallerConfirmText] = useState("");
  const [documentPendingDelete, setDocumentPendingDelete] = useState<InstallerDocument | null>(null);
  const [deletingDocumentPath, setDeletingDocumentPath] = useState("");
  const [reopenPayWeek, setReopenPayWeek] = useState<InstallerPayWeekSummary | null>(null);
  const [reopeningPayWeek, setReopeningPayWeek] = useState(false);
  const [message, setMessage] = useState("");
  const [profileEditing, setProfileEditing] = useState(false);
  const [linkedWorkFilter, setLinkedWorkFilter] = useState<LinkedWorkFilter>("open");
  const [linkedWorkLimit, setLinkedWorkLimit] = useState(12);
  const [linkedWorkModalOpen, setLinkedWorkModalOpen] = useState(false);
  useBodyScrollLock(linkedWorkModalOpen);

  const [installer, setInstaller] = useState<Installer | null>(null);
  const [documents, setDocuments] = useState<InstallerDocument[]>([]);
  const [linkedJobs, setLinkedJobs] = useState<InstallerLinkedJob[]>([]);
  const [payReviews, setPayReviews] = useState<InstallerPayReview[]>([]);
  const [activePayRateCount, setActivePayRateCount] = useState<number | null>(null);
  const [profilePhoto, setProfilePhoto] = useState<InstallerDocument | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [documentType, setDocumentType] = useState("Insurance");
  const installerDocumentFileInputRef = useRef<HTMLInputElement | null>(null);
  const portalIdentity = usePortalIdentity();
  const canViewInstaller = portalCanViewOperations(portalIdentity.role, portalIdentity.roleSource);
  const canWork = portalCanWork(portalIdentity.role, portalIdentity.roleSource);
  const canDelete = portalCanDelete(portalIdentity.role, portalIdentity.roleSource);

  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const installerNameInputRef = useRef<HTMLInputElement | null>(null);
  const installerCompanyInputRef = useRef<HTMLInputElement | null>(null);
  const installerPhoneInputRef = useRef<HTMLInputElement | null>(null);
  const installerEmailInputRef = useRef<HTMLInputElement | null>(null);
  const handledProfileFocusRef = useRef("");
  const handledSectionFocusRef = useRef("");

  const loadInstaller = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const loadPayReviews = async () => {
        const withLineData = await supabase
          .from("installer_pay_reviews")
          .select("id, job_id, work_date, status, estimated_pay, approved_pay, review_notes, pay_line_notes, pay_line_snapshot, approved_at, exported_at, jobs(id, job_number, material_type, customers(name))")
          .eq("installer_id", installerId)
          .order("work_date", { ascending: false })
          .limit(100);

        if (withLineData.error && isMissingInstallerPayLineColumns(withLineData.error)) {
          return supabase
            .from("installer_pay_reviews")
            .select("id, job_id, work_date, status, estimated_pay, approved_pay, review_notes, approved_at, exported_at, jobs(id, job_number, material_type, customers(name))")
            .eq("installer_id", installerId)
            .order("work_date", { ascending: false })
            .limit(100);
        }

        return withLineData;
      };

      const [
        { data, error },
        { data: storageData, error: storageError },
        { data: linkedJobsData, error: linkedJobsError },
        { data: payReviewsData, error: payReviewsError },
        { count: payRateCount, error: payRateCountError },
      ] = await withPortalDataTimeout(Promise.all([
        supabase.from("installers").select("*").eq("id", installerId).single(),
        supabase.storage.from("job-documents").list(`installers/${installerId}`, {
          limit: 100,
          sortBy: { column: "created_at", order: "desc" },
        }),
        supabase
          .from("jobs")
          .select("id, job_number, material_type, status, job_phase, install_date, completion_date, customers(name)")
          .eq("installer_id", installerId)
          .order("install_date", { ascending: false })
          .limit(100),
        loadPayReviews(),
        supabase
          .from("installer_pay_rules")
          .select("id", { count: "exact", head: true })
          .eq("is_active", true),
      ]), "Installer profile");

      if (error) {
        setInstaller(null);
        setLinkedJobs([]);
        setPayReviews([]);
        setActivePayRateCount(null);
        setMessage(error.message);
        return;
      }

      const typed = data as Installer;
      setInstaller(typed);
      setName(cleanDisplayValue(typed.name));
      setCompany(cleanDisplayValue(typed.company));
      setPhone(cleanDisplayValue(typed.phone));
      setEmail(cleanDisplayValue(typed.email));
      setNotes(getVisibleWorkspaceNote(typed.notes));

      if (linkedJobsError) {
        console.error("Installer linked jobs load error:", linkedJobsError);
        setLinkedJobs([]);
      } else {
        setLinkedJobs((linkedJobsData as InstallerLinkedJob[]) ?? []);
      }

      if (payReviewsError) {
        if (!isMissingRelationError(payReviewsError, "installer_pay_reviews")) {
          console.error("Installer pay review load error:", payReviewsError);
        }
        setPayReviews([]);
      } else {
        setPayReviews((payReviewsData as InstallerPayReview[]) ?? []);
      }

      if (payRateCountError) {
        if (!isMissingRelationError(payRateCountError, "installer_pay_rules")) {
          console.error("Installer pay rates count load error:", payRateCountError);
        }
        setActivePayRateCount(null);
      } else {
        setActivePayRateCount(payRateCount ?? 0);
      }

      if (storageError) {
        console.error("Installer docs load error:", storageError);
        setDocuments([]);
        setProfilePhoto(null);
      } else {
        const rows = (storageData ?? [])
          .filter((item) => item.name && !item.name.endsWith("/"))
          .map((item) => ({
            name: item.name,
            path: `installers/${installerId}/${item.name}`,
            created_at: item.created_at,
            type: parseInstallerDocumentType(item.name),
          }));

        const photoRows = rows
          .filter((row) => row.name.startsWith(PROFILE_PHOTO_PREFIX))
          .sort((a, b) => {
            const aTime = new Date(a.created_at || 0).getTime();
            const bTime = new Date(b.created_at || 0).getTime();
            return bTime - aTime;
          });

        setProfilePhoto(photoRows[0] || null);
        setDocuments(rows.filter((row) => !row.name.startsWith(PROFILE_PHOTO_PREFIX)));
      }
    } catch (error) {
      console.error("Installer profile load failure:", error);
      setInstaller(null);
      setDocuments([]);
      setLinkedJobs([]);
      setPayReviews([]);
      setActivePayRateCount(null);
      setProfilePhoto(null);
      setMessage(getPortalAsyncErrorMessage(error, "Installer profile could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [installerId]);

  useEffect(() => {
    if (!portalIdentity.loading && !portalIdentity.authenticated) {
      router.push("/login");
    }
  }, [portalIdentity.authenticated, portalIdentity.loading, router]);

  useEffect(() => {
    if (portalIdentity.loading || !portalIdentity.authenticated || !canViewInstaller) {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void loadInstaller();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    canViewInstaller,
    loadInstaller,
    portalIdentity.authenticated,
    portalIdentity.loading,
  ]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!canWork) {
      setMessage("Read-only access cannot change installers.");
      return;
    }

    const saveModel = buildInstallerProfileSaveModel({
      company,
      email,
      name,
      notes,
      phone,
      profileEditing,
    });

    if (!saveModel.ok) {
      setMessage(saveModel.error);
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("installers")
          .update(saveModel.payload)
          .eq("id", installerId),
        "Save installer profile"
      );

      if (error) {
        throw error;
      }

      await loadInstaller();
      setProfileEditing(false);
      setMessage("Installer updated successfully.");
    } catch (error) {
      console.error("Installer profile save failed:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Installer profile could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function handleUploadDocument() {
    if (!canWork) {
      setMessage("Read-only access cannot change installer documents.");
      return;
    }
    if (!selectedFile) {
      setMessage("Choose a file first.");
      return;
    }

    setUploading(true);
    setMessage("");

    const isProfilePhotoUpload = documentType === "Profile Photo";
    const validation = validateDocumentUpload(selectedFile, { imageOnly: isProfilePhotoUpload });
    if (!validation.ok) {
      setMessage(validation.message);
      setUploading(false);
      return;
    }

    const safeType = sanitizeStorageSegment(documentType, "Document");
    const fileName = isProfilePhotoUpload
      ? `${PROFILE_PHOTO_PREFIX}${buildStorageFileName(selectedFile)}`
      : `${safeType}__${buildStorageFileName(selectedFile)}`;
    const filePath = `installers/${installerId}/${fileName}`;

    try {
      const { error } = await withPortalDataTimeout(
        supabase.storage
          .from("job-documents")
          .upload(filePath, selectedFile, { upsert: false }),
        "Upload installer document"
      );

      if (error) {
        throw error;
      }

      setSelectedFile(null);
      setDocumentType("Insurance");
      await loadInstaller();
      setMessage("Document uploaded.");
    } catch (error) {
      console.error("Installer document upload failed:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Installer document could not be uploaded."));
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteDocument(path: string) {
    if (!canDelete) {
      setMessage("Only admins can delete installer documents.");
      return;
    }

    setDeletingDocumentPath(path);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase.storage.from("job-documents").remove([path]),
        "Delete installer document"
      );

      if (error) {
        throw error;
      }

      await loadInstaller();
      setDocumentPendingDelete(null);
      setMessage("Document deleted.");
    } catch (error) {
      console.error("Installer document delete failed:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Installer document could not be deleted."));
    } finally {
      setDeletingDocumentPath("");
    }
  }

  const documentCounts = useMemo(() => {
    const counts = new Map<string, number>();
    documents.forEach((doc) => {
      counts.set(doc.type, (counts.get(doc.type) || 0) + 1);
    });
    if (profilePhoto) {
      counts.set("Profile Photo", (counts.get("Profile Photo") || 0) + 1);
    }
    return counts;
  }, [documents, profilePhoto]);

  const linkedJobStats = useMemo(() => {
    return getInstallerLinkedJobStats(linkedJobs);
  }, [linkedJobs]);
  const filteredLinkedJobs = useMemo(() => {
    return linkedJobs.filter((job) => {
      const open = isJobOpen({ status: job.status, job_phase: job.job_phase });
      if (linkedWorkFilter === "open") return open;
      if (linkedWorkFilter === "recent_closed") return !open;
      return true;
    });
  }, [linkedJobs, linkedWorkFilter]);
  const visibleLinkedJobs = useMemo(
    () => filteredLinkedJobs.slice(0, linkedWorkLimit),
    [filteredLinkedJobs, linkedWorkLimit]
  );
  const installerPayFinancials = useMemo(() => {
    return summarizeInstallerPayReviews(payReviews);
  }, [payReviews]);
  const printInstallerPayWeek = useCallback(
    (week: InstallerPayWeekSummary) => {
      const printMarkup = buildInstallerPayWeekPrintHtml({ installer, week });
      printHtmlDocument(printMarkup, () => {
        setMessage("Installer bill print could not start from this browser.");
      });
    },
    [installer]
  );

  async function handleReopenInstallerPayWeek() {
    if (!reopenPayWeek) return;
    if (!canWork) {
      setMessage("Read-only access cannot reopen installer pay weeks.");
      return;
    }

    const exportedReviewIds = reopenPayWeek.rows
      .filter((review) => review.status === INSTALLER_PAY_STATUS.EXPORTED)
      .map((review) => review.id);

    if (exportedReviewIds.length === 0) {
      setReopenPayWeek(null);
      setMessage("This week does not have exported pay rows to reopen.");
      return;
    }

    setReopeningPayWeek(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("installer_pay_reviews")
          .update({
            status: INSTALLER_PAY_STATUS.READY,
            approved_at: null,
            exported_at: null,
          })
          .in("id", exportedReviewIds)
          .eq("installer_id", installerId),
        "Reopen installer weekly bill"
      );

      if (error) throw error;

      await loadInstaller();
      setReopenPayWeek(null);
      setMessage(`${formatWeekEndingReference(reopenPayWeek.weekEnd)} reopened for changes.`);
    } catch (error) {
      console.error("Installer pay week reopen failed:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Installer weekly bill could not be reopened."));
    } finally {
      setReopeningPayWeek(false);
    }
  }

  const installerDeletePhrase = `DELETE ${
    cleanDisplayValue(name) || cleanDisplayValue(installer?.name) || "INSTALLER"
  }`;
  const profileDirty = installer
    ? cleanDisplayValue(name) !== cleanDisplayValue(installer.name) ||
      cleanDisplayValue(company) !== cleanDisplayValue(installer.company) ||
      cleanDisplayValue(phone) !== cleanDisplayValue(installer.phone) ||
      cleanDisplayValue(email) !== cleanDisplayValue(installer.email) ||
      cleanDisplayValue(notes) !== getVisibleWorkspaceNote(installer.notes)
    : false;
  const requiredDocumentMissing = useMemo(
    () =>
      REQUIRED_INSTALLER_DOCUMENT_TYPES.filter(
        (label) => (documentCounts.get(label) || 0) === 0
      ),
    [documentCounts]
  );
  const nextDocumentUploadType = requiredDocumentMissing[0] || documentType;
  const coreDocumentSummary =
    requiredDocumentMissing.length === 0
      ? "Core installer documents are complete."
      : `Missing ${requiredDocumentMissing.join(", ")}.`;
  const installerDocumentStatusRows = useMemo(
    () => buildInstallerDocumentStatusRows(documentCounts),
    [documentCounts]
  );
  const installerSetupRows = useMemo(
    () =>
      buildInstallerSetupRows({
        activePayRateCount,
        installer,
        requiredDocumentMissing,
      }),
    [activePayRateCount, installer, requiredDocumentMissing]
  );
  const installerWorkloadRows = useMemo(
    () =>
      buildInstallerWorkloadRows({
        linkedJobs,
        readyPayTotal: installerPayFinancials.readyTotal,
        approvedPayTotal: installerPayFinancials.approvedTotal,
      }),
    [installerPayFinancials.approvedTotal, installerPayFinancials.readyTotal, linkedJobs]
  );
  const focusInstallerProfileField = useCallback(
    (preferred?: InstallerProfileFocus) => {
      const target =
        preferred ??
        (!cleanDisplayValue(name)
          ? "name"
          : !getDisplayPhone(phone)
            ? "phone"
            : !cleanDisplayValue(email)
              ? "email"
              : undefined);

      document.getElementById("installer-profile")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });

      if (!target) return;
      setProfileEditing(true);

      const fieldRefs = {
        name: installerNameInputRef,
        company: installerCompanyInputRef,
        phone: installerPhoneInputRef,
        email: installerEmailInputRef,
      };

      window.setTimeout(() => {
        fieldRefs[target].current?.focus();
      }, 250);
    },
    [email, name, phone]
  );

  useEffect(() => {
    if (loading || !installer || !requestedInstallerProfileFocus) return;

    const requestKey = `${installer.id}:${requestedInstallerProfileFocus}`;
    if (handledProfileFocusRef.current === requestKey) return;
    handledProfileFocusRef.current = requestKey;

    window.setTimeout(() => {
      focusInstallerProfileField(requestedInstallerProfileFocus);
    }, 0);
  }, [focusInstallerProfileField, installer, loading, requestedInstallerProfileFocus]);

  useEffect(() => {
    if (loading || !installer) return;

    const requestKey = [
      installer.id,
      requestedSection || "",
      requestedDocumentType || "",
      requestedLinkedWorkFilter || "",
    ].join(":");
    if (handledSectionFocusRef.current === requestKey) return;
    if (!requestedSection && !requestedDocumentType && !requestedLinkedWorkFilter) return;
    handledSectionFocusRef.current = requestKey;

    window.setTimeout(() => {
      if (requestedDocumentType) {
        setDocumentType(requestedDocumentType);
        document.getElementById("installer-document-upload")?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
        window.setTimeout(() => installerDocumentFileInputRef.current?.focus(), 250);
        return;
      }

      if (requestedLinkedWorkFilter) {
        setLinkedWorkFilter(requestedLinkedWorkFilter);
        setLinkedWorkLimit(6);
        setLinkedWorkModalOpen(true);
        return;
      }

      if (requestedSection === "documents") {
        document.getElementById("installer-documents")?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      if (requestedSection === "linked_work") {
        setLinkedWorkModalOpen(true);
      }
    }, 0);
  }, [installer, loading, requestedDocumentType, requestedLinkedWorkFilter, requestedSection]);

  function handleInstallerDocumentChecklistSelect(label: string) {
    setDocumentType(label);
    if (activeTab !== "documents") {
      router.push(`${installerBasePath}?tab=documents&documentType=${encodeURIComponent(label)}`);
    }
    window.setTimeout(
      () => {
        document.getElementById("installer-document-upload")?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
        window.setTimeout(() => installerDocumentFileInputRef.current?.focus(), 250);
      },
      activeTab === "documents" ? 0 : 200
    );
  }

  function selectLinkedWorkFilter(nextFilter: LinkedWorkFilter) {
    setLinkedWorkFilter(nextFilter);
    setLinkedWorkLimit(6);
  }

  async function handleDeleteInstaller() {
    if (!installer) return;
    if (!canDelete) {
      setMessage("Only admins can delete installers.");
      return;
    }

    const installerLabel =
      cleanDisplayValue(name) || cleanDisplayValue(installer.name) || "this installer";
    const openLinkedJobs = linkedJobs.filter((job) =>
      isJobOpen({ status: job.status, job_phase: job.job_phase })
    );

    if (linkedJobs.length > 0) {
      setMessage(
        `${installerLabel} still has ${openLinkedJobs.length} open and ${linkedJobs.length} total linked job(s). Reassign or remove those jobs before deleting this installer.`
      );
      return;
    }

    setDeletingInstaller(true);
    setMessage("");

    try {
      const { data: storedFiles, error: listError } = await withPortalDataTimeout(
        supabase.storage
          .from("job-documents")
          .list(`installers/${installerId}`, { limit: 200 }),
        "List installer documents"
      );

      if (listError) {
        throw listError;
      }

      const filePaths =
        (storedFiles ?? [])
          .filter((item) => item.name && !item.name.endsWith("/"))
          .map((item) => `installers/${installerId}/${item.name}`) ?? [];

      if (filePaths.length > 0) {
        const { error: removeError } = await withPortalDataTimeout(
          supabase.storage.from("job-documents").remove(filePaths),
          "Delete installer documents"
        );

        if (removeError) {
          throw removeError;
        }
      }

      const { error } = await withPortalDataTimeout(
        supabase.from("installers").delete().eq("id", installerId),
        "Delete installer profile"
      );

      if (error) {
        throw error;
      }

      setDeleteInstallerModalOpen(false);
      setDeleteInstallerConfirmText("");
      router.push("/installers");
      router.refresh();
    } catch (error) {
      console.error("Installer delete failed:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Could not delete installer."));
      setDeletingInstaller(false);
    }
  }

  if (portalIdentity.loading) {
    return <AuthStateScreen state="checking" />;
  }

  if (!portalIdentity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Installer Profile" userEmail={portalIdentity.userEmail}>
      {!canViewInstaller ? (
        <RestrictedAccessPanel
          role={portalIdentity.role}
          title="Installer profiles are not available for your role"
          detail="Installer contact details, documents, and linked work stay inside operational and read-only portal access."
        />
      ) : loading ? (
        <LoadingPanel label="Loading installer..." />
      ) : !installer ? (
        <EmptyPanel label="Installer not found." />
      ) : (
        <div className="space-y-6">
          <section className="panel-shell p-4 lg:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap gap-2">
                <InstallerSectionPill
                  href={`${installerBasePath}?tab=profile`}
                  label="Profile"
                  active={activeTab === "profile"}
                />
                <InstallerSectionPill
                  href={`${installerBasePath}?tab=financials`}
                  label="Financials"
                  active={activeTab === "financials"}
                />
                <InstallerSectionPill
                  href={`${installerBasePath}?tab=documents`}
                  label="Documents"
                  active={activeTab === "documents"}
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setDeleteInstallerConfirmText("");
                  setDeleteInstallerModalOpen(true);
                }}
                disabled={!canDelete || deletingInstaller}
                className="inline-flex justify-center border border-[#d9a29d] bg-white px-4 py-2.5 text-sm font-semibold text-[#8d3d34] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deletingInstaller ? "Deleting..." : "Delete"}
              </button>
            </div>

          </section>

          {message ? <FeedbackMessage>{message}</FeedbackMessage> : null}

          {activeTab === "profile" ? (
            <div className="space-y-4">
              <section className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
                <form
                  id="installer-profile"
                  onSubmit={handleSave}
                  className="panel-section scroll-mt-28 p-4"
                >
                  <div className="flex flex-col items-center text-center">
                    <InstallerProfilePhotoPreview
                      profilePhoto={profilePhoto}
                      installerId={installerId}
                      installerName={cleanDisplayValue(installer.name) || "Installer"}
                      onViewError={setMessage}
                    />
                    <div className="mt-3 text-lg font-semibold text-[var(--ink-strong)]">
                      {cleanDisplayValue(installer.name) || "Unnamed installer"}
                    </div>
                    <div className="text-sm text-[var(--ink-muted)]">
                      {cleanDisplayValue(installer.company) || "Installer"}
                    </div>
                  </div>

                  <div className="mt-4 space-y-3 text-sm">
                    <Field label="Phone">
                      <input
                        ref={installerPhoneInputRef}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        inputMode="tel"
                        autoComplete="tel"
                        readOnly={!profileEditing}
                        aria-readonly={!profileEditing}
                        className={getProfileFieldClass(profileEditing)}
                      />
                    </Field>
                    <Field label="Email">
                      <input
                        ref={installerEmailInputRef}
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        readOnly={!profileEditing}
                        aria-readonly={!profileEditing}
                        className={getProfileFieldClass(profileEditing)}
                      />
                    </Field>
                    <Field label="Company">
                      <input
                        ref={installerCompanyInputRef}
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        readOnly={!profileEditing}
                        aria-readonly={!profileEditing}
                        className={getProfileFieldClass(profileEditing)}
                      />
                    </Field>
                  </div>

                  <div className="mt-4 flex gap-2">
                    {profileEditing ? (
                      <button
                        type="submit"
                        disabled={!canWork || saving || !profileDirty}
                        className="ops-primary-action flex-1 px-3 py-2 text-sm font-semibold disabled:opacity-50"
                      >
                        {saving ? "Saving..." : "Save"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canWork}
                        onClick={() => {
                          setProfileEditing(true);
                          window.setTimeout(() => installerPhoneInputRef.current?.focus(), 0);
                        }}
                        className="ops-action-link flex-1 px-3 py-2 text-sm font-semibold disabled:opacity-50"
                      >
                        Edit Profile
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleInstallerDocumentChecklistSelect("Profile Photo")}
                      disabled={!canWork}
                      className="ops-action-link px-3 py-2 text-sm font-semibold disabled:opacity-50"
                    >
                      Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => setLinkedWorkModalOpen(true)}
                      className="ops-action-link px-3 py-2 text-sm font-semibold"
                    >
                      Work
                    </button>
                  </div>
                </form>

                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-3">
                    <InstallerDetailCard
                      title="Certifications / Docs"
                      rows={installerDocumentStatusRows}
                      empty="No documents uploaded"
                    />
                    <InstallerDetailCard
                      title="Compliance / Setup"
                      rows={installerSetupRows}
                    />
                    <InstallerDetailCard
                      title="Current Workload"
                      rows={installerWorkloadRows}
                    />
                  </div>

                  <section className="panel-section p-4">
                    <div className="grid gap-4 md:grid-cols-4">
                      <InstallerPerformanceMetric label="Jobs Completed" value={String(linkedJobStats.closedJobs)} />
                      <InstallerPerformanceMetric label="Open Work" value={String(linkedJobStats.openJobs)} />
                      <InstallerPerformanceMetric label="Documents" value={String(documents.length)} />
                      <InstallerPerformanceMetric
                        label="Open Pay"
                        value={formatInstallerPayMoney(
                          installerPayFinancials.readyTotal + installerPayFinancials.approvedTotal
                        )}
                      />
                    </div>
                  </section>

                  <section className="panel-section overflow-hidden p-0">
                    <div className="flex items-center justify-between gap-3 border-b border-[var(--line-soft)] px-4 py-3">
                      <h3 className="text-base font-semibold tracking-tight text-[var(--ink-strong)]">Assigned Jobs</h3>
                      <button
                        type="button"
                        onClick={() => setLinkedWorkModalOpen(true)}
                        className="ops-action-link px-3 py-2 text-xs font-semibold"
                      >
                        View All
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="ops-table min-w-[720px]">
                        <thead>
                          <tr>
                            <th>Job</th>
                            <th>Customer</th>
                            <th>Date</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {linkedJobs.slice(0, 5).map((linkedJob) => {
                            const customerName =
                              cleanDisplayValue(
                                Array.isArray(linkedJob.customers)
                                  ? linkedJob.customers[0]?.name
                                  : linkedJob.customers?.name
                              ) || "Customer not set";
                            const open = isJobOpen({
                              status: linkedJob.status,
                              job_phase: linkedJob.job_phase,
                            });

                            return (
                              <tr key={`profile-linked-${linkedJob.id}`}>
                                <td>
                                  <Link href={`/jobs/${linkedJob.id}`} className="font-semibold text-[var(--accent-dark)] underline-offset-2 hover:underline">
                                    {getInstallerLinkedWorkOrderNumber(linkedJob)}
                                  </Link>
                                </td>
                                <td>{customerName}</td>
                                <td>{formatLinkedJobDate(linkedJob.install_date)}</td>
                                <td>
                                  <span className={`inline-flex rounded-[4px] border px-2 py-1 text-xs font-semibold ${open ? "border-blue-200 bg-blue-50 text-blue-700" : "border-green-200 bg-green-50 text-green-700"}`}>
                                    {open ? "Open" : "Closed"}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                          {linkedJobs.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="px-4 py-5 text-center text-sm text-[var(--ink-muted)]">
                                No linked jobs yet.
                              </td>
                            </tr>
                          ) : null}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              </section>


              {linkedWorkModalOpen && (
                <InstallerLinkedWorkModal
                  filteredCount={filteredLinkedJobs.length}
                  filter={linkedWorkFilter}
                  installerName={cleanDisplayValue(installer.name) || ""}
                  jobs={visibleLinkedJobs}
                  stats={linkedJobStats}
                  formatDate={formatLinkedJobDate}
                  getWorkOrderNumber={getInstallerLinkedWorkOrderNumber}
                  onClose={() => setLinkedWorkModalOpen(false)}
                  onFilterChange={selectLinkedWorkFilter}
                  onShowMore={() =>
                    setLinkedWorkLimit((current) => Math.min(current + 12, filteredLinkedJobs.length))
                  }
                />
              )}
            </div>
          ) : null}

          {activeTab === "financials" ? (
            <InstallerFinancialsPanel
              installerName={installer.name}
              financials={installerPayFinancials}
              payReviews={payReviews}
              canWork={canWork}
              onPrintWeek={printInstallerPayWeek}
              onReopenWeek={setReopenPayWeek}
            />
          ) : null}

          {activeTab === "documents" ? (
            <InstallerDocumentsPanel
              coreDocumentSummary={coreDocumentSummary}
              documents={documents}
              documentType={documentType}
              documentCounts={documentCounts}
              selectedFile={selectedFile}
              nextDocumentUploadType={nextDocumentUploadType}
              requiredDocumentMissing={requiredDocumentMissing}
              installerId={installerId}
              canWork={canWork}
              canDelete={canDelete}
              uploading={uploading}
              deletingDocumentPath={deletingDocumentPath}
              fileInputRef={installerDocumentFileInputRef}
              onSelectDocumentType={handleInstallerDocumentChecklistSelect}
              onDocumentTypeChange={setDocumentType}
              onFileChange={setSelectedFile}
              onUpload={handleUploadDocument}
              onDeleteDocument={setDocumentPendingDelete}
              onViewError={setMessage}
            />
          ) : null}

          {reopenPayWeek && (
            <InstallerReopenWeekModal
              weekEnd={reopenPayWeek.weekEnd}
              busy={reopeningPayWeek}
              onCancel={() => {
                if (reopeningPayWeek) return;
                setReopenPayWeek(null);
              }}
              onConfirm={() => void handleReopenInstallerPayWeek()}
            />
          )}

          {deleteInstallerModalOpen && (
            <InstallerDeleteModal
              installerLabel={cleanDisplayValue(name) || cleanDisplayValue(installer.name) || "this installer"}
              confirmPhrase={installerDeletePhrase}
              confirmText={deleteInstallerConfirmText}
              busy={deletingInstaller}
              onConfirmTextChange={setDeleteInstallerConfirmText}
              onCancel={() => {
                if (deletingInstaller) return;
                setDeleteInstallerConfirmText("");
                setDeleteInstallerModalOpen(false);
              }}
              onConfirm={() => void handleDeleteInstaller()}
            />
          )}

          {documentPendingDelete && (
            <InstallerDocumentDeleteModal
              documentName={documentPendingDelete.name}
              busy={deletingDocumentPath === documentPendingDelete.path}
              onCancel={() => {
                if (deletingDocumentPath) return;
                setDocumentPendingDelete(null);
              }}
              onConfirm={() => void handleDeleteDocument(documentPendingDelete.path)}
            />
          )}

        </div>
      )}
    </AppShell>
  );
}
