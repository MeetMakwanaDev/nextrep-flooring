"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import {
  DocumentAction,
  DocumentFoldersSidebar,
  DocumentsHeaderPanel,
  JobDocumentRow,
  OfficeFileRow,
  RemoveOfficeFileConfirmation,
  StoredOfficeDocumentRow,
} from "@/components/documents-page-ui";
import { FeedbackMessage } from "@/components/feedback-state";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import {
  DOCUMENT_FILE_INPUT_ACCEPT,
} from "@/lib/document-upload-policy";
import {
  DOCUMENT_LIBRARY,
} from "@/lib/document-center";
import {
  cleanDocumentValue,
  buildOfficeFileUploadModel,
  formatOfficeDocumentName,
  formatOfficeFileDate,
  formatOfficeFileSize,
  getJobDocumentCustomerName,
  getDocumentFolderMeta,
  getDocumentPagination,
  getFocusedLibraryDocumentId,
  getJobDocumentJob,
  getJobDocumentJobNumber,
  getJobDocumentName,
  getSelectedJobDocument,
  getSelectedLibraryDocument,
  getSelectedOfficeFileRecord,
  isDocumentSectionTarget,
  type DocumentFolderKey,
  type DocumentMessageTone,
  type JobDocumentLibraryRow,
  type OfficeLibraryFile,
} from "@/lib/documents-page-helpers";
import { openAuthenticatedDocument } from "@/lib/open-authenticated-document";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { portalCanDelete, portalHasMinRole, usePortalIdentity } from "@/lib/portal-role";
import { getOfficeDocumentStoragePrefix } from "@/lib/storage-path-policy";
import { supabase } from "@/lib/supabase";

const STORED_OFFICE_DOCUMENTS = DOCUMENT_LIBRARY.filter((doc) => Boolean(doc.href));
const OFFICE_DOCUMENT_PREFIX = getOfficeDocumentStoragePrefix();
const OFFICE_DOCUMENT_DIRECTORY = OFFICE_DOCUMENT_PREFIX.replace(/\/$/, "");
const JOB_DOCUMENT_PAGE_SIZE = 40;

export default function DocumentsPage() {
  return (
    <Suspense fallback={<AuthStateScreen state="checking" />}>
      <DocumentsPageContent />
    </Suspense>
  );
}

function DocumentsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const identity = usePortalIdentity();
  const requestedSectionParam = searchParams.get("section");
  const requestedSection = isDocumentSectionTarget(requestedSectionParam) ? requestedSectionParam : undefined;
  const requestedDocumentId = searchParams.get("doc") || "";

  const [documentMessage, setDocumentMessage] = useState("");
  const [documentMessageTone, setDocumentMessageTone] = useState<DocumentMessageTone>("neutral");
  const [officeFiles, setOfficeFiles] = useState<OfficeLibraryFile[]>([]);
  const [officeFilesLoading, setOfficeFilesLoading] = useState(true);
  const [jobDocuments, setJobDocuments] = useState<JobDocumentLibraryRow[]>([]);
  const [jobDocumentCount, setJobDocumentCount] = useState(0);
  const [allJobDocumentCount, setAllJobDocumentCount] = useState(0);
  const [waiverJobDocumentCount, setWaiverJobDocumentCount] = useState(0);
  const [jobDocumentPage, setJobDocumentPage] = useState(1);
  const [jobDocumentsLoading, setJobDocumentsLoading] = useState(true);
  const [selectedOfficeFile, setSelectedOfficeFile] = useState<File | null>(null);
  const [officeUploading, setOfficeUploading] = useState(false);
  const [deletingOfficeFilePath, setDeletingOfficeFilePath] = useState("");
  const [officeFilePendingRemove, setOfficeFilePendingRemove] = useState<OfficeLibraryFile | null>(null);
  const [officeRefreshKey, setOfficeRefreshKey] = useState(0);
  const [selectedLibraryDocumentId, setSelectedLibraryDocumentId] = useState("");
  const [selectedOfficeFilePath, setSelectedOfficeFilePath] = useState("");
  const [selectedJobDocumentId, setSelectedJobDocumentId] = useState("");
  const officeFileInputRef = useRef<HTMLInputElement | null>(null);
  const handledDeepLinkRef = useRef("");
  const canViewDocuments = portalHasMinRole(identity.role, "office_staff");
  const canDeleteOfficeFiles = portalCanDelete(identity.role, identity.roleSource);
  const [activeDocumentFolder, setActiveDocumentFolder] = useState<DocumentFolderKey>(
    requestedSection === "office-library" ? "office-library" : "job-documents"
  );

  useEffect(() => {
    if (!identity.loading && !identity.authenticated) {
      router.push("/login");
    }
  }, [identity.authenticated, identity.loading, router]);

  useEffect(() => {
    if (identity.loading) return;

    if (!identity.authenticated || !canViewDocuments) {
      setOfficeFiles([]);
      setOfficeFilesLoading(false);
      setJobDocuments([]);
      setJobDocumentCount(0);
      setAllJobDocumentCount(0);
      setWaiverJobDocumentCount(0);
      setJobDocumentsLoading(false);
      return;
    }

    let active = true;
    async function loadOfficeFiles() {
      setOfficeFilesLoading(true);

      try {
        const { data, error } = await withPortalDataTimeout(
          supabase.storage.from("job-documents").list(OFFICE_DOCUMENT_DIRECTORY, {
            limit: 100,
            sortBy: { column: "updated_at", order: "desc" },
          }),
          "Office files"
        );

        if (!active) return;

        if (error) {
          setOfficeFiles([]);
          setDocumentMessage(error.message || "Office files could not be loaded.");
          setDocumentMessageTone("danger");
          return;
        }

        const files = (data ?? [])
          .filter((row) => row.name && !row.name.endsWith("/"))
          .map<OfficeLibraryFile>((row) => ({
            name: row.name,
            filePath: `${OFFICE_DOCUMENT_PREFIX}${row.name}`,
            updatedAt: row.updated_at ?? row.created_at ?? null,
            size: typeof row.metadata?.size === "number" ? row.metadata.size : null,
          }));

        setOfficeFiles(files);
      } catch (error) {
        if (!active) return;
        setOfficeFiles([]);
        setDocumentMessage(getPortalAsyncErrorMessage(error, "Office files could not be loaded."));
        setDocumentMessageTone("danger");
      } finally {
        if (active) setOfficeFilesLoading(false);
      }
    }

    void loadOfficeFiles();

    return () => {
      active = false;
    };
  }, [canViewDocuments, identity.authenticated, identity.loading, officeRefreshKey]);

  useEffect(() => {
    if (identity.loading) return;

    if (!identity.authenticated || !canViewDocuments) {
      setJobDocuments([]);
      setJobDocumentCount(0);
      setJobDocumentsLoading(false);
      return;
    }

    let active = true;
    async function loadJobDocuments() {
      setJobDocumentsLoading(true);
      const pageStart = (jobDocumentPage - 1) * JOB_DOCUMENT_PAGE_SIZE;
      const pageEnd = pageStart + JOB_DOCUMENT_PAGE_SIZE - 1;

      try {
        let documentQuery = supabase
          .from("job_documents")
          .select(
            "id, job_id, file_name, file_path, document_type, include_on_work_order, created_at, jobs(id, job_number, customers(name))",
            { count: "exact" }
          )
          .order("created_at", { ascending: false })
          .range(pageStart, pageEnd);

        if (activeDocumentFolder === "waivers") {
          documentQuery = documentQuery.ilike("document_type", "%waiver%");
        }

        const [documentResult, allCountResult, waiverCountResult] = await Promise.all([
          withPortalDataTimeout(documentQuery, "Job document library"),
          withPortalDataTimeout(
            supabase.from("job_documents").select("id", { count: "exact", head: true }),
            "Job document count"
          ),
          withPortalDataTimeout(
            supabase
              .from("job_documents")
              .select(
                "id",
                { count: "exact", head: true }
              )
              .ilike("document_type", "%waiver%"),
            "Waiver document count"
          ),
        ]);

        const { data, error, count } = documentResult;

        if (!active) return;

        if (error) {
          setJobDocuments([]);
          setJobDocumentCount(0);
          setDocumentMessage(error.message || "Job documents could not be loaded.");
          setDocumentMessageTone("danger");
          return;
        }

        const pageRows = (data as JobDocumentLibraryRow[]) ?? [];
        setJobDocuments(pageRows);
        setJobDocumentCount(typeof count === "number" ? count : pageStart + pageRows.length);
        if (!allCountResult.error) setAllJobDocumentCount(allCountResult.count ?? 0);
        if (!waiverCountResult.error) setWaiverJobDocumentCount(waiverCountResult.count ?? 0);

      } catch (error) {
        if (!active) return;
        setJobDocuments([]);
        setJobDocumentCount(0);
        setDocumentMessage(getPortalAsyncErrorMessage(error, "Job documents could not be loaded."));
        setDocumentMessageTone("danger");
      } finally {
        if (active) setJobDocumentsLoading(false);
      }
    }

    void loadJobDocuments();

    return () => {
      active = false;
    };
  }, [activeDocumentFolder, canViewDocuments, identity.authenticated, identity.loading, jobDocumentPage]);

  useEffect(() => {
    if (identity.loading || !identity.authenticated || !canViewDocuments) return;

    const focusedDocument = STORED_OFFICE_DOCUMENTS.find((doc) => doc.id === requestedDocumentId);
    const requestKey = [requestedSection || "", focusedDocument?.id || ""].join(":");

    if (handledDeepLinkRef.current === requestKey) return;
    if (!requestedSection && !focusedDocument) return;
    handledDeepLinkRef.current = requestKey;

    window.setTimeout(() => {
      if (focusedDocument) {
        document.getElementById(`document-library-${focusedDocument.id}`)?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
        return;
      }

      if (requestedSection) {
        document.getElementById(requestedSection)?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    }, 0);
  }, [
    canViewDocuments,
    identity.authenticated,
    identity.loading,
    requestedDocumentId,
    requestedSection,
  ]);

  const focusedDocumentId = getFocusedLibraryDocumentId(STORED_OFFICE_DOCUMENTS, requestedDocumentId);
  const officeLibraryFocused = requestedSection === "office-library" || Boolean(focusedDocumentId);
  useEffect(() => {
    if (officeLibraryFocused) setActiveDocumentFolder("office-library");
  }, [officeLibraryFocused]);

  const activeJobDocuments = jobDocuments;
  const activeLibraryDocumentId =
    selectedLibraryDocumentId || focusedDocumentId || STORED_OFFICE_DOCUMENTS[0]?.id || "";
  const selectedLibraryDocument = useMemo(
    () => getSelectedLibraryDocument(STORED_OFFICE_DOCUMENTS, activeLibraryDocumentId),
    [activeLibraryDocumentId]
  );
  const selectedOfficeFileRecord = useMemo(
    () => getSelectedOfficeFileRecord(officeFiles, selectedOfficeFilePath),
    [officeFiles, selectedOfficeFilePath]
  );
  const selectedJobDocument = useMemo(
    () => getSelectedJobDocument(activeJobDocuments, selectedJobDocumentId),
    [activeJobDocuments, selectedJobDocumentId]
  );
  const jobDocumentPagination = getDocumentPagination(
    jobDocumentCount,
    jobDocumentPage,
    JOB_DOCUMENT_PAGE_SIZE
  );
  const jobDocumentPageCount = jobDocumentPagination.pageCount;
  const activeFolderMeta = getDocumentFolderMeta({
    activeDocumentFolder,
    jobDocumentCount,
    jobDocumentsLoading,
    officeFiles,
    officeFilesLoading,
    pagination: jobDocumentPagination,
    storedOfficeDocuments: STORED_OFFICE_DOCUMENTS,
  });

  useEffect(() => {
    if (jobDocumentPage > jobDocumentPageCount) {
      setJobDocumentPage(jobDocumentPageCount);
    }
  }, [jobDocumentPage, jobDocumentPageCount]);

  if (identity.loading) return <AuthStateScreen state="checking" />;

  if (!identity.authenticated) return <AuthStateScreen state="redirecting" />;

  function showDocumentMessage(message: string, tone: DocumentMessageTone = "neutral") {
    setDocumentMessage(message);
    setDocumentMessageTone(tone);
  }

  async function openOfficeFile(file: OfficeLibraryFile) {
    showDocumentMessage("");
    try {
      await openAuthenticatedDocument(`/api/documents/office?path=${encodeURIComponent(file.filePath)}`);
    } catch (error) {
      showDocumentMessage(error instanceof Error ? error.message : "Office file could not be opened.", "danger");
    }
  }

  async function openJobDocument(document: JobDocumentLibraryRow) {
    showDocumentMessage("");
    try {
      await openAuthenticatedDocument(`/api/documents/job/${document.id}`);
    } catch (error) {
      showDocumentMessage(error instanceof Error ? error.message : "Job document could not be opened.", "danger");
    }
  }

  async function uploadOfficeFile() {
    const uploadModel = buildOfficeFileUploadModel({
      file: selectedOfficeFile,
      officeDocumentPrefix: OFFICE_DOCUMENT_PREFIX,
    });
    if (!uploadModel.ok) {
      showDocumentMessage(uploadModel.message, "warning");
      return;
    }

    setOfficeUploading(true);
    showDocumentMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase.storage.from("job-documents").upload(uploadModel.filePath, uploadModel.file, { upsert: false }),
        "Office file upload"
      );

      if (error) {
        showDocumentMessage(error.message || "Office file could not be uploaded.", "danger");
        return;
      }

      setSelectedOfficeFile(null);
      if (officeFileInputRef.current) officeFileInputRef.current.value = "";
      setOfficeRefreshKey((key) => key + 1);
      showDocumentMessage("Office file uploaded.", "success");
    } catch (error) {
      showDocumentMessage(getPortalAsyncErrorMessage(error, "Office file could not be uploaded."), "danger");
    } finally {
      setOfficeUploading(false);
    }
  }

  async function deleteOfficeFile(file: OfficeLibraryFile) {
    if (!canDeleteOfficeFiles) {
      showDocumentMessage("Only admins can remove office files.", "warning");
      return;
    }

    setDeletingOfficeFilePath(file.filePath);
    showDocumentMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase.storage.from("job-documents").remove([file.filePath]),
        "Office file remove"
      );

      if (error) {
        showDocumentMessage(error.message || "Office file could not be removed.", "danger");
        return;
      }

      setOfficeFilePendingRemove(null);
      setOfficeRefreshKey((key) => key + 1);
      showDocumentMessage("Office file removed.", "success");
    } catch (error) {
      showDocumentMessage(getPortalAsyncErrorMessage(error, "Office file could not be removed."), "danger");
    } finally {
      setDeletingOfficeFilePath("");
    }
  }

  function selectDocumentFolder(folder: DocumentFolderKey) {
    setActiveDocumentFolder(folder);

    if (folder === "job-documents" || folder === "waivers") {
      setJobDocumentPage(1);
      setSelectedOfficeFilePath("");
      return;
    }

    if (folder === "office-library") {
      setSelectedOfficeFilePath("");
    }
  }

  return (
    <AppShell title="Documents" userEmail={identity.userEmail}>
      <div className="space-y-4">
        <DocumentsHeaderPanel />

        {!canViewDocuments ? (
          <RestrictedAccessPanel
            role={identity.role}
            title="Document center is limited for your role"
            detail="Company documents stay available to staff and admins so reusable office files do not end up exposed too broadly."
            actionHref="/settings"
            actionLabel="Open Settings"
          />
        ) : (
          <>
            <section className="panel-section overflow-hidden">
              <div className="grid xl:grid-cols-[200px_minmax(0,1fr)_340px]">
                <DocumentFoldersSidebar
                  activeFolder={activeDocumentFolder}
                  jobDocumentCount={allJobDocumentCount || jobDocumentCount}
                  waiverDocumentCount={waiverJobDocumentCount}
                  officeLibraryCount={STORED_OFFICE_DOCUMENTS.length + officeFiles.length}
                  uploadCount={officeFiles.length}
                  onSelectFolder={selectDocumentFolder}
                />
                <div className="min-w-0 border-r border-[var(--line-soft)]">
                  <div className="flex flex-col gap-3 border-b border-[var(--line-soft)] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                        {activeFolderMeta.eyebrow}
                      </div>
                      <h3 className="mt-1 text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
                        {activeFolderMeta.title}
                      </h3>
                    </div>
                    <div className="text-sm text-[var(--ink-muted)]">
                      {activeFolderMeta.countLabel}
                    </div>
                  </div>

                  <div>
                    {activeDocumentFolder === "office-library" ? (
                      <div className="divide-y divide-[var(--line-soft)]">
                        {STORED_OFFICE_DOCUMENTS.map((doc) => {
                          const selected = selectedLibraryDocument?.id === doc.id && !selectedOfficeFilePath;
                          return (
                            <StoredOfficeDocumentRow
                              key={doc.id}
                              title={doc.title}
                              description={doc.description}
                              category={doc.category}
                              location={doc.location}
                              selected={selected}
                              onClick={() => {
                                setSelectedLibraryDocumentId(doc.id);
                                setSelectedOfficeFilePath("");
                              }}
                            />
                          );
                        })}
                        {officeFiles.map((file) => {
                          const selected = selectedOfficeFileRecord?.filePath === file.filePath && Boolean(selectedOfficeFilePath);
                          return (
                            <OfficeFileRow
                              key={file.filePath}
                              title={formatOfficeDocumentName(file.name)}
                              detail="Uploaded office file"
                              sizeLabel={formatOfficeFileSize(file.size)}
                              dateLabel={formatOfficeFileDate(file.updatedAt)}
                              selected={selected}
                              onClick={() => setSelectedOfficeFilePath(file.filePath)}
                            />
                          );
                        })}
                        {officeFilesLoading ? (
                          <div className="px-4 py-5 text-sm text-[var(--ink-muted)]">Loading office files...</div>
                        ) : null}
                      </div>
                    ) : activeDocumentFolder === "uploads" ? (
                      <div className="divide-y divide-[var(--line-soft)]">
                        {officeFilesLoading ? (
                          <div className="px-4 py-5 text-sm text-[var(--ink-muted)]">Loading office files...</div>
                        ) : officeFiles.length === 0 ? (
                          <div className="px-4 py-5 text-sm text-[var(--ink-muted)]">No uploaded office files yet.</div>
                        ) : (
                          officeFiles.map((file) => (
                            <OfficeFileRow
                              key={file.filePath}
                              title={formatOfficeDocumentName(file.name)}
                              detail="Office library"
                              sizeLabel={formatOfficeFileSize(file.size)}
                              dateLabel={formatOfficeFileDate(file.updatedAt)}
                              selected={selectedOfficeFileRecord?.filePath === file.filePath}
                              onClick={() => setSelectedOfficeFilePath(file.filePath)}
                            />
                          ))
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="hidden grid-cols-[minmax(0,1fr)_150px] border-b border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-[var(--ink-muted)] sm:grid">
                          <div>Name / Type</div>
                          <div className="text-right">Job / Customer</div>
                        </div>

                        {jobDocumentsLoading ? (
                          <div className="border-b border-[var(--line-soft)] px-4 py-5 text-sm text-[var(--ink-muted)]">
                            Loading job documents...
                          </div>
                        ) : activeJobDocuments.length === 0 ? (
                          <div className="border-b border-[var(--line-soft)] px-4 py-5 text-sm text-[var(--ink-muted)]">
                            No documents found in this folder.
                          </div>
                        ) : (
                          <div className="divide-y divide-[var(--line-soft)]">
                            {activeJobDocuments.map((document) => {
                              const selected = selectedJobDocument?.id === document.id;
                              const documentType = cleanDocumentValue(document.document_type) || "Document";
                              return (
                                <JobDocumentRow
                                  key={document.id}
                                  fileName={getJobDocumentName(document)}
                                  documentType={documentType}
                                  packetLabel={document.include_on_work_order ? "Included" : "Internal"}
                                  includeOnPacket={Boolean(document.include_on_work_order)}
                                  jobNumber={getJobDocumentJobNumber(document)}
                                  customerName={getJobDocumentCustomerName(document)}
                                  dateLabel={formatOfficeFileDate(document.created_at)}
                                  selected={selected}
                                  onClick={() => setSelectedJobDocumentId(document.id)}
                                />
                              );
                            })}
                          </div>
                        )}

                        {(activeDocumentFolder === "job-documents" || activeDocumentFolder === "waivers") &&
                        !jobDocumentsLoading &&
                        jobDocumentCount > JOB_DOCUMENT_PAGE_SIZE ? (
                          <div className="flex flex-col gap-2 border-t border-[var(--line-soft)] px-4 py-3 text-sm text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              Showing {jobDocumentPagination.rangeStart}-{jobDocumentPagination.rangeEnd} of {jobDocumentCount}
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setJobDocumentPage((page) => Math.max(1, page - 1))}
                                disabled={jobDocumentPage <= 1}
                                className="ops-action-link px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                              >
                                Prev
                              </button>
                              <span className="text-xs font-semibold text-[var(--ink-muted)]">
                                Page {jobDocumentPage} of {jobDocumentPageCount}
                              </span>
                              <button
                                type="button"
                                onClick={() => setJobDocumentPage((page) => Math.min(jobDocumentPageCount, page + 1))}
                                disabled={jobDocumentPage >= jobDocumentPageCount}
                                className="ops-action-link px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </>
                    )}
                  </div>
                </div>

                <aside className="bg-[var(--panel-alt)] p-4">
                  <div className="border border-[var(--line-soft)] bg-white p-4">
                    {activeDocumentFolder === "office-library" && !selectedOfficeFilePath ? (
                      <>
                        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                          Selected Document
                        </div>
                        {selectedLibraryDocument ? (
                          <>
                            <h4 className="mt-2 text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
                              {selectedLibraryDocument.title}
                            </h4>
                            <div className="mt-3 grid gap-2 text-sm">
                              <div className="flex justify-between gap-3 border-b border-[var(--line-soft)] pb-2">
                                <span className="text-[var(--ink-muted)]">Type</span>
                                <span className="font-medium text-[var(--ink-strong)]">{selectedLibraryDocument.category}</span>
                              </div>
                              <div className="flex justify-between gap-3 border-b border-[var(--line-soft)] pb-2">
                                <span className="text-[var(--ink-muted)]">Location</span>
                                <span className="text-right font-medium text-[var(--ink-strong)]">
                                  {selectedLibraryDocument.location}
                                </span>
                              </div>
                            </div>
                            <div className="mt-4">
                              <DocumentAction item={selectedLibraryDocument} onDocumentMessage={showDocumentMessage} />
                            </div>
                          </>
                        ) : null}
                      </>
                    ) : activeDocumentFolder === "uploads" || (activeDocumentFolder === "office-library" && selectedOfficeFilePath) ? (
                      <>
                        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                          Uploaded File
                        </div>
                        {selectedOfficeFileRecord ? (
                          <>
                            <h4 className="mt-2 break-words text-sm font-semibold text-[var(--ink-strong)]">
                              {formatOfficeDocumentName(selectedOfficeFileRecord.name)}
                            </h4>
                            <div className="mt-3 text-sm text-[var(--ink-muted)]">
                              {formatOfficeFileSize(selectedOfficeFileRecord.size)} / {formatOfficeFileDate(selectedOfficeFileRecord.updatedAt)}
                            </div>
                            <div className="mt-4 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => void openOfficeFile(selectedOfficeFileRecord)}
                                className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-sm font-semibold text-white"
                              >
                                Open
                              </button>
                              {canDeleteOfficeFiles ? (
                                <button
                                  type="button"
                                  onClick={() => setOfficeFilePendingRemove(selectedOfficeFileRecord)}
                                  className="border border-[#d9a29d] bg-white px-3 py-2 text-sm font-semibold text-[#8d3d34]"
                                >
                                  Remove
                                </button>
                              ) : null}
                            </div>
                          </>
                        ) : (
                          <div className="mt-2 text-sm text-[var(--ink-muted)]">No uploaded files yet.</div>
                        )}
                        <div className="mt-5 border-t border-[var(--line-soft)] pt-4">
                          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                            Upload Office File
                          </div>
                          <div className="mt-3 space-y-3">
                            <input
                              ref={officeFileInputRef}
                              type="file"
                              accept={DOCUMENT_FILE_INPUT_ACCEPT}
                              onChange={(event) => setSelectedOfficeFile(event.target.files?.[0] ?? null)}
                              className="block w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm text-[var(--ink-soft)]"
                            />
                            <button
                              type="button"
                              onClick={() => void uploadOfficeFile()}
                              disabled={officeUploading || !selectedOfficeFile}
                              className="w-full border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-sm font-semibold text-white disabled:opacity-55"
                            >
                              {officeUploading ? "Uploading..." : "Upload"}
                            </button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                          Selected File
                        </div>
                        {selectedJobDocument ? (
                          <>
                            <h4 className="mt-2 break-words text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
                              {getJobDocumentName(selectedJobDocument)}
                            </h4>
                            <div className="mt-3 grid gap-2 text-sm">
                              <div className="flex justify-between gap-3 border-b border-[var(--line-soft)] pb-2">
                                <span className="text-[var(--ink-muted)]">Job</span>
                                <span className="font-semibold text-[var(--ink-strong)]">
                                  {getJobDocumentJobNumber(selectedJobDocument)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-3 border-b border-[var(--line-soft)] pb-2">
                                <span className="text-[var(--ink-muted)]">Customer</span>
                                <span className="text-right font-medium text-[var(--ink-strong)]">
                                  {getJobDocumentCustomerName(selectedJobDocument)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-3 border-b border-[var(--line-soft)] pb-2">
                                <span className="text-[var(--ink-muted)]">Type</span>
                                <span className="text-right font-medium text-[var(--ink-strong)]">
                                  {cleanDocumentValue(selectedJobDocument.document_type) || "Document"}
                                </span>
                              </div>
                              <div className="flex justify-between gap-3">
                                <span className="text-[var(--ink-muted)]">Uploaded</span>
                                <span className="text-right font-medium text-[var(--ink-strong)]">
                                  {formatOfficeFileDate(selectedJobDocument.created_at)}
                                </span>
                              </div>
                            </div>
                            <div className="mt-4 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => void openJobDocument(selectedJobDocument)}
                                className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-sm font-semibold text-white"
                              >
                                Open File
                              </button>
                              {getJobDocumentJob(selectedJobDocument)?.id ? (
                                <Link
                                  href={`/jobs/${getJobDocumentJob(selectedJobDocument)?.id}?tab=documents`}
                                  className="ops-action-link px-3 py-2 text-sm font-semibold"
                                >
                                  Open Job
                                </Link>
                              ) : null}
                            </div>
                          </>
                        ) : (
                          <div className="mt-2 text-sm font-medium text-[var(--ink-muted)]">
                            No document selected.
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  {documentMessage ? (
                    <div className="mt-3">
                      <FeedbackMessage tone={documentMessageTone}>{documentMessage}</FeedbackMessage>
                    </div>
                  ) : null}
                </aside>
              </div>
            </section>

          </>
        )}

        {officeFilePendingRemove ? (
          <RemoveOfficeFileConfirmation
            file={officeFilePendingRemove}
            busy={deletingOfficeFilePath === officeFilePendingRemove.filePath}
            onCancel={() => {
              if (!deletingOfficeFilePath) setOfficeFilePendingRemove(null);
            }}
            onConfirm={() => void deleteOfficeFile(officeFilePendingRemove)}
          />
        ) : null}
      </div>
    </AppShell>
  );
}
