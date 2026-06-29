import { cleanDisplayValue } from "@/lib/job-workflow";

export type CustomerDuplicateCandidate = {
  id: string;
  name: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  created_at?: string | null;
};

export type CustomerDuplicateInput = {
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
};

export type CustomerDuplicateMatch = {
  customer: CustomerDuplicateCandidate;
  score: number;
  reasons: string[];
};

export function normalizeCustomerPhone(value: string | null | undefined) {
  const digits = cleanDisplayValue(value).replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("1")) return digits.slice(-10);
  return digits;
}

function normalizeText(value: string | null | undefined) {
  return cleanDisplayValue(value)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(street|st)\b/g, "st")
    .replace(/\b(avenue|ave)\b/g, "ave")
    .replace(/\b(road|rd)\b/g, "rd")
    .replace(/\b(lane|ln)\b/g, "ln")
    .replace(/\b(drive|dr)\b/g, "dr")
    .replace(/\b(court|ct)\b/g, "ct")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeEmail(value: string | null | undefined) {
  return cleanDisplayValue(value).toLowerCase();
}

function compactAddress(value: string | null | undefined) {
  return normalizeText(value).replace(/\b(apartment|apt|unit|suite|ste)\b\s*[a-z0-9-]*/g, "").trim();
}

function hasUsablePhone(value: string) {
  return value.length >= 7;
}

function phoneMatches(left: string, right: string) {
  if (!hasUsablePhone(left) || !hasUsablePhone(right)) return false;
  return left === right || left.slice(-7) === right.slice(-7);
}

function textMatches(left: string, right: string) {
  if (!left || !right) return false;
  return left === right || left.includes(right) || right.includes(left);
}

function addReason(reasons: string[], reason: string) {
  if (!reasons.includes(reason)) reasons.push(reason);
}

export function getCustomerDuplicateMatches(
  input: CustomerDuplicateInput,
  candidates: CustomerDuplicateCandidate[]
): CustomerDuplicateMatch[] {
  const inputName = normalizeText(input.name);
  const inputPhone = normalizeCustomerPhone(input.phone);
  const inputEmail = normalizeEmail(input.email);
  const inputAddress = compactAddress(input.address);
  const inputCity = normalizeText(input.city);
  const inputState = normalizeText(input.state);

  if (!inputName && !hasUsablePhone(inputPhone) && !inputEmail && !inputAddress) {
    return [];
  }

  return candidates
    .map<CustomerDuplicateMatch | null>((customer) => {
      const candidateName = normalizeText(customer.name);
      const candidatePhone = normalizeCustomerPhone(customer.phone);
      const candidateEmail = normalizeEmail(customer.email);
      const candidateAddress = compactAddress(customer.address);
      const candidateCity = normalizeText(customer.city);
      const candidateState = normalizeText(customer.state);
      const reasons: string[] = [];
      let score = 0;

      if (inputEmail && candidateEmail && inputEmail === candidateEmail) {
        score += 95;
        addReason(reasons, "same email");
      }

      if (phoneMatches(inputPhone, candidatePhone)) {
        score += inputPhone === candidatePhone ? 90 : 75;
        addReason(reasons, "same phone");
      }

      if (inputName && candidateName) {
        if (inputName === candidateName) {
          score += 45;
          addReason(reasons, "same name");
        } else if (textMatches(inputName, candidateName)) {
          score += 28;
          addReason(reasons, "similar name");
        }
      }

      if (inputAddress && candidateAddress) {
        if (inputAddress === candidateAddress) {
          score += 45;
          addReason(reasons, "same address");
        } else if (textMatches(inputAddress, candidateAddress)) {
          score += 28;
          addReason(reasons, "similar address");
        }
      }

      if (inputCity && candidateCity && inputCity === candidateCity) score += 6;
      if (inputState && candidateState && inputState === candidateState) score += 4;

      const hasStrongContactMatch =
        reasons.includes("same email") || reasons.includes("same phone");
      const hasNameAddressMatch =
        (reasons.includes("same name") || reasons.includes("similar name")) &&
        (reasons.includes("same address") || reasons.includes("similar address"));

      if (!hasStrongContactMatch && !hasNameAddressMatch && score < 70) {
        return null;
      }

      return { customer, score, reasons };
    })
    .filter((match): match is CustomerDuplicateMatch => Boolean(match))
    .sort((left, right) => right.score - left.score)
    .slice(0, 5);
}

export function hasHighConfidenceCustomerDuplicate(matches: CustomerDuplicateMatch[]) {
  return matches.some((match) => match.score >= 80);
}
