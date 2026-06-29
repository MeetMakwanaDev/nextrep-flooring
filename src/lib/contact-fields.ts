import { cleanDisplayValue } from "@/lib/job-workflow";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isLikelyEmail(value: string | null | undefined) {
  const cleaned = cleanDisplayValue(value).toLowerCase();
  return Boolean(cleaned && EMAIL_PATTERN.test(cleaned));
}

export function extractEmail(value: string | null | undefined) {
  const cleaned = cleanDisplayValue(value);
  return cleaned.match(/[^\s@]+@[^\s@]+\.[^\s@]+/)?.[0] || "";
}

export function normalizePhoneDigits(value: string | null | undefined) {
  return cleanDisplayValue(value).replace(/\D/g, "");
}

export function isLikelyPhone(value: string | null | undefined) {
  const cleaned = cleanDisplayValue(value);
  if (!cleaned || cleaned.includes("@")) return false;

  const digits = normalizePhoneDigits(cleaned);
  if (digits.length < 7) return false;

  const letters = cleaned.match(/[A-Za-z]+/g) ?? [];
  const nonExtensionWords = letters.filter((word) => !/^(ext|extension|x)$/i.test(word));
  return nonExtensionWords.length === 0;
}

export function getDisplayPhone(value: string | null | undefined) {
  const cleaned = cleanDisplayValue(value);
  return isLikelyPhone(cleaned) ? cleaned : "";
}

export function getPhoneFieldIssue(value: string | null | undefined) {
  const cleaned = cleanDisplayValue(value);
  if (!cleaned || isLikelyPhone(cleaned)) return "";

  const email = extractEmail(cleaned);
  if (email) return `Phone field contains an email address: ${email}.`;
  return "Phone field has text that does not look like a phone number.";
}

export function getMisfiledContactName(value: string | null | undefined) {
  const cleaned = cleanDisplayValue(value);
  if (!cleaned || isLikelyPhone(cleaned) || cleaned.includes("@")) return "";
  if (!/^[A-Za-z][A-Za-z\s'.-]{1,48}$/.test(cleaned)) return "";
  return cleaned.replace(/\s+/g, " ");
}

export function getCustomerNoteContactName(value: string | null | undefined) {
  const cleaned = cleanDisplayValue(value);
  if (!cleaned) return "";

  const contactLine = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => /^contact\s*:/i.test(line));

  if (!contactLine) return "";
  return cleanDisplayValue(contactLine.replace(/^contact\s*:/i, ""));
}

export function removeCustomerNoteContactLine(value: string | null | undefined) {
  const cleaned = cleanDisplayValue(value);
  if (!cleaned) return "";

  return cleaned
    .split(/\r?\n/)
    .filter((line) => !/^contact\s*:/i.test(line.trim()))
    .join("\n")
    .trim();
}

export function getRequiredPhoneError(value: string | null | undefined, label = "Phone") {
  const cleaned = cleanDisplayValue(value);
  if (!cleaned) return `${label} is required.`;
  const issue = getPhoneFieldIssue(cleaned);
  if (!issue) return "";
  return `${label} does not look like a phone number. Move names, notes, or email addresses into the right field.`;
}

export function getOptionalPhoneError(value: string | null | undefined, label = "Phone") {
  const cleaned = cleanDisplayValue(value);
  if (!cleaned) return "";
  const issue = getPhoneFieldIssue(cleaned);
  if (!issue) return "";
  return `${label} does not look like a phone number. Move names, notes, or email addresses into the right field.`;
}

export function getOptionalEmailError(value: string | null | undefined, label = "Email") {
  const cleaned = cleanDisplayValue(value);
  if (!cleaned || isLikelyEmail(cleaned)) return "";
  return `${label} does not look like a valid email address.`;
}
