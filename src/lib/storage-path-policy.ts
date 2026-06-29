export function getJobDocumentStoragePrefix(jobId: string) {
  return `${jobId}/`;
}

export function getLeadDocumentStoragePrefix(leadId: string) {
  return `sales-leads/${leadId}/`;
}

export function getInstallerDocumentStoragePrefix(installerId: string) {
  return `installers/${installerId}/`;
}

export function getOfficeDocumentStoragePrefix() {
  return "office-library/";
}

export function isStoragePathWithinPrefix(filePath: string | null | undefined, prefix: string) {
  const normalizedPath = (filePath || "").trim();
  const normalizedPrefix = prefix.trim();

  return Boolean(
    normalizedPath &&
      normalizedPrefix &&
      normalizedPath.startsWith(normalizedPrefix) &&
      !normalizedPath.includes("..")
  );
}
