import { cleanDisplayValue } from "@/lib/job-workflow";

export type ScheduleRepairIssue = "missing_installer" | "missing_arrival" | "missing_route";

type ScheduleRepairHrefInput = {
  date?: string | null;
  issue?: ScheduleRepairIssue;
  jobNumber?: number | string | null;
};

export function buildScheduleRepairHref({ date, issue, jobNumber }: ScheduleRepairHrefInput) {
  const params = new URLSearchParams();
  const cleanedDate = cleanDisplayValue(date);
  const cleanedJobNumber = cleanDisplayValue(
    jobNumber === null || jobNumber === undefined ? "" : String(jobNumber)
  );

  if (cleanedDate) params.set("date", cleanedDate.slice(0, 10));
  if (issue) params.set("issue", issue);
  if (cleanedJobNumber) params.set("search", cleanedJobNumber);

  const query = params.toString();
  return query ? `/schedule?${query}` : "/schedule";
}
