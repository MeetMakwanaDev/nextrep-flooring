import { buildCustomerLeaveBehindPdf } from "./customer-leave-behind-generator.js";

export type LeaveBehindVariant = "bw" | "color";

export type LeaveBehindJob = {
  jobNumber?: number | string | null;
  customerName?: string | null;
  installDate?: string | null;
  materialType?: string | null;
  quantity?: number | string | null;
  unit?: string | null;
  installAddress?: string | null;
};

export async function generateCustomerLeaveBehindPdf({
  variant,
  job,
}: {
  variant: LeaveBehindVariant;
  job?: LeaveBehindJob;
}) {
  return buildCustomerLeaveBehindPdf({ variant, job });
}
