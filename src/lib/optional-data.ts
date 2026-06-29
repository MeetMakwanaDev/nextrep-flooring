export type OptionalDataError = {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
};

function errorText(error: OptionalDataError | null | undefined) {
  return `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""}`.trim();
}

export function isMissingOptionalRelation(error: OptionalDataError | null | undefined) {
  if (!error) return false;

  const code = error.code || "";
  const text = errorText(error);

  return (
    code === "42P01" ||
    code === "42703" ||
    code === "PGRST116" ||
    code === "PGRST205" ||
    /relation .* does not exist/i.test(text) ||
    /column .* does not exist/i.test(text) ||
    /could not find the table/i.test(text) ||
    /schema cache/i.test(text)
  );
}

export function getOptionalFeatureMessage(featureLabel: string) {
  return `${featureLabel} will appear after setup is complete.`;
}

export function formatMoney(amount: number | null | undefined) {
  const safeAmount = Number(amount || 0);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeAmount);
}

export function formatDateLabel(value: string | null | undefined) {
  if (!value) return "--";

  const normalized = value.includes("T") ? new Date(value) : new Date(`${value}T00:00:00`);
  if (Number.isNaN(normalized.getTime())) return value;

  return normalized.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
