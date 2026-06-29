import type { DocumentLibraryItem } from "@/lib/document-center";
import {
  buildStorageFileName,
  validateDocumentUpload,
} from "@/lib/document-upload-policy";

export type DocumentMessageTone = "neutral" | "warning" | "danger" | "success";

export type OfficeLibraryFile = {
  name: string;
  filePath: string;
  updatedAt: string | null;
  size: number | null;
};

export type JobDocumentLibraryRow = {
  id: string;
  job_id: string;
  file_name: string | null;
  file_path: string | null;
  document_type: string | null;
  include_on_work_order: boolean | null;
  created_at: string | null;
  jobs?:
    | {
        id: string;
        job_number: number | null;
        customers?:
          | {
              name: string | null;
            }[]
          | {
              name: string | null;
            }
          | null;
      }[]
    | {
        id: string;
        job_number: number | null;
        customers?:
          | {
              name: string | null;
            }[]
          | {
              name: string | null;
            }
          | null;
      }
    | null;
};

export type DocumentSectionTarget = "office-library";
export type DocumentFolderKey = "job-documents" | "waivers" | "office-library" | "uploads";
export type DocumentFolderMeta = {
  eyebrow: string;
  title: string;
  countLabel: string;
};
export type DocumentPagination = {
  pageCount: number;
  rangeStart: number;
  rangeEnd: number;
};
export type OfficeFileUploadModel =
  | {
      ok: true;
      file: File;
      filePath: string;
    }
  | {
      ok: false;
      message: string;
    };

export function isDocumentSectionTarget(value: string | null): value is DocumentSectionTarget {
  return value === "office-library";
}

export function formatOfficeDocumentName(name: string) {
  return name.replace(/^\d+-/, "") || name;
}

export function formatOfficeFileSize(size: number | null) {
  if (!size || size <= 0) return "Size unknown";
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  if (size >= 1024) return `${Math.round(size / 1024)} KB`;
  return `${size} B`;
}

export function formatOfficeFileDate(value: string | null) {
  if (!value) return "No date";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "No date";
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function cleanDocumentValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  return trimmed || "";
}

export function getJobDocumentName(document: JobDocumentLibraryRow) {
  return cleanDocumentValue(document.file_name) || cleanDocumentValue(document.file_path)?.split("/").pop() || "Document";
}

export function getJobDocumentJob(document: JobDocumentLibraryRow) {
  return Array.isArray(document.jobs) ? document.jobs[0] : document.jobs;
}

export function getJobDocumentCustomerName(document: JobDocumentLibraryRow) {
  const job = getJobDocumentJob(document);
  const customer = Array.isArray(job?.customers) ? job?.customers[0] : job?.customers;
  return cleanDocumentValue(customer?.name) || "--";
}

export function getJobDocumentJobNumber(document: JobDocumentLibraryRow) {
  const jobNumber = getJobDocumentJob(document)?.job_number;
  return typeof jobNumber === "number" ? String(jobNumber) : "--";
}

export function getFocusedLibraryDocumentId(
  storedOfficeDocuments: DocumentLibraryItem[],
  requestedDocumentId: string
) {
  return storedOfficeDocuments.some((doc) => doc.id === requestedDocumentId) ? requestedDocumentId : "";
}

export function getSelectedLibraryDocument(
  storedOfficeDocuments: DocumentLibraryItem[],
  activeLibraryDocumentId: string
) {
  return (
    storedOfficeDocuments.find((doc) => doc.id === activeLibraryDocumentId) ??
    storedOfficeDocuments[0]
  );
}

export function getSelectedOfficeFileRecord(
  officeFiles: OfficeLibraryFile[],
  selectedOfficeFilePath: string
) {
  return officeFiles.find((file) => file.filePath === selectedOfficeFilePath) ?? officeFiles[0] ?? null;
}

export function getSelectedJobDocument(
  jobDocuments: JobDocumentLibraryRow[],
  selectedJobDocumentId: string
) {
  return (
    jobDocuments.find((document) => document.id === selectedJobDocumentId) ??
    jobDocuments[0] ??
    null
  );
}

export function getDocumentPagination(totalCount: number, page: number, pageSize: number): DocumentPagination {
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  return {
    pageCount,
    rangeStart: totalCount === 0 ? 0 : (page - 1) * pageSize + 1,
    rangeEnd: Math.min(page * pageSize, totalCount),
  };
}

export function buildOfficeFileUploadModel({
  file,
  officeDocumentPrefix,
}: {
  file: File | null;
  officeDocumentPrefix: string;
}): OfficeFileUploadModel {
  if (!file) {
    return { ok: false, message: "Choose a file before uploading it to the office library." };
  }

  const validation = validateDocumentUpload(file);
  if (!validation.ok) {
    return { ok: false, message: validation.message };
  }

  return {
    ok: true,
    file,
    filePath: `${officeDocumentPrefix}${buildStorageFileName(file)}`,
  };
}

export function getDocumentFolderMeta({
  activeDocumentFolder,
  jobDocumentCount,
  jobDocumentsLoading,
  officeFiles,
  officeFilesLoading,
  pagination,
  storedOfficeDocuments,
}: {
  activeDocumentFolder: DocumentFolderKey;
  jobDocumentCount: number;
  jobDocumentsLoading: boolean;
  officeFiles: OfficeLibraryFile[];
  officeFilesLoading: boolean;
  pagination: DocumentPagination;
  storedOfficeDocuments: DocumentLibraryItem[];
}): DocumentFolderMeta {
  if (activeDocumentFolder === "office-library") {
    return {
      eyebrow: "Office Library",
      title: "Forms, agreements, logo, and QR",
      countLabel: `${storedOfficeDocuments.length + officeFiles.length} files`,
    };
  }

  if (activeDocumentFolder === "uploads") {
    return {
      eyebrow: "Uploads",
      title: "Protected office uploads",
      countLabel: officeFilesLoading ? "Loading..." : `${officeFiles.length} files`,
    };
  }

  if (activeDocumentFolder === "waivers") {
    return {
      eyebrow: "Waivers",
      title: "Signed waiver files",
      countLabel: jobDocumentsLoading
        ? "Loading..."
        : jobDocumentCount > 0
          ? `${pagination.rangeStart}-${pagination.rangeEnd} of ${jobDocumentCount}`
          : "0 files",
    };
  }

  return {
    eyebrow: "Job Documents",
    title: "Customer, job, and floor plan files",
    countLabel: jobDocumentsLoading
      ? "Loading..."
      : jobDocumentCount > 0
        ? `${pagination.rangeStart}-${pagination.rangeEnd} of ${jobDocumentCount}`
        : "0 files",
  };
}
