const DOCUMENT_UPLOAD_MAX_BYTES = 50 * 1024 * 1024;
const IMAGE_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;

const DOCUMENT_EXTENSIONS = new Set([
  "csv",
  "doc",
  "docx",
  "heic",
  "heif",
  "jpeg",
  "jpg",
  "pdf",
  "png",
  "txt",
  "webp",
  "xls",
  "xlsx",
]);

const IMAGE_EXTENSIONS = new Set(["heic", "heif", "jpeg", "jpg", "png", "webp"]);

export const DOCUMENT_FILE_INPUT_ACCEPT = [
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".heic",
  ".heif",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".csv",
  ".txt",
].join(",");

export const IMAGE_FILE_INPUT_ACCEPT = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/heic",
  "image/heif",
  ".heic",
  ".heif",
].join(",");

function formatBytes(bytes: number) {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

function getExtension(fileName: string) {
  const match = fileName.toLowerCase().match(/\.([a-z0-9]+)$/);
  return match?.[1] || "";
}

export function sanitizeStorageSegment(value: string, fallback = "file") {
  const sanitized = value
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/(^[.-]+|[.-]+$)/g, "");

  return sanitized || fallback;
}

export function buildStorageFileName(file: File) {
  const extension = getExtension(file.name);
  const withoutExtension = extension ? file.name.slice(0, -(extension.length + 1)) : file.name;
  const safeBase = sanitizeStorageSegment(withoutExtension, "document");
  return `${Date.now()}-${safeBase}${extension ? `.${extension}` : ""}`;
}

export function validateDocumentUpload(
  file: File,
  options?: {
    imageOnly?: boolean;
  }
) {
  const imageOnly = options?.imageOnly ?? false;
  const maxBytes = imageOnly ? IMAGE_UPLOAD_MAX_BYTES : DOCUMENT_UPLOAD_MAX_BYTES;
  const allowedExtensions = imageOnly ? IMAGE_EXTENSIONS : DOCUMENT_EXTENSIONS;
  const extension = getExtension(file.name);

  if (file.size <= 0) {
    return { ok: false, message: "Choose a non-empty file before uploading." };
  }

  if (file.size > maxBytes) {
    return {
      ok: false,
      message: `This file is too large. Maximum upload size is ${formatBytes(maxBytes)}.`,
    };
  }

  if (!extension || !allowedExtensions.has(extension)) {
    return {
      ok: false,
      message: imageOnly
        ? "Upload a PNG, JPG, WEBP, HEIC, or HEIF image."
        : "Upload a PDF, image, Office document, CSV, or TXT file.",
    };
  }

  return { ok: true, message: "" };
}
