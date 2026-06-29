import {
  normalizeInstallerPayRateKey,
  type InstallerPayRate,
} from "@/lib/installer-pay";
import { cleanDisplayValue } from "@/lib/job-workflow";

export type RateFormState = {
  materialKey: string;
  materialLabel: string;
  unit: string;
  rateAmount: string;
  notes: string;
  isActive: boolean;
};

export const PAY_RATE_UNITS = ["SYD", "SF", "LF", "EA", "MI"];

export function formatMoney(value: number | string | null | undefined) {
  const parsed = typeof value === "number" ? value : Number(value || 0);
  if (!Number.isFinite(parsed) || parsed <= 0) return "--";
  return parsed.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  });
}

export function parseRateInput(value: string) {
  const parsed = value.trim() ? Number(value) : 0;
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function toRateForm(rate: InstallerPayRate): RateFormState {
  return {
    materialKey: cleanDisplayValue(rate.material_key),
    materialLabel: cleanDisplayValue(rate.material_label),
    unit: cleanDisplayValue(rate.unit) || "EA",
    rateAmount: rate.rate_amount ? String(rate.rate_amount) : "",
    notes: cleanDisplayValue(rate.notes),
    isActive: rate.is_active !== false,
  };
}

export function createBlankRateForm(): RateFormState {
  return {
    materialKey: "",
    materialLabel: "",
    unit: "EA",
    rateAmount: "",
    notes: "",
    isActive: true,
  };
}

export function getConfiguredRateKey(rate: InstallerPayRate) {
  return `${normalizeInstallerPayRateKey(rate.material_key || rate.material_label)}:${cleanDisplayValue(rate.unit).toUpperCase()}`;
}
