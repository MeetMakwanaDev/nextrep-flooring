import {
  isJobAssigned,
  isJobClosed,
  isJobOpen,
  needsCloseout,
  needsMaterial,
  type JobWorkflowInput,
} from "@/lib/job-workflow";

type CustomerJobInput = JobWorkflowInput & {
  customer_id?: string | null;
  customerId?: string | null;
  install_date?: string | null;
  installDate?: string | null;
  completion_date?: string | null;
  completionDate?: string | null;
};

export type CustomerJobWorkspaceSummary = {
  customerId: string;
  totalJobs: number;
  openJobs: number;
  closedJobs: number;
  awaitingMaterialJobs: number;
  closeoutJobs: number;
  unassignedJobs: number;
  nextInstallDate: string | null;
  lastInstallDate: string | null;
};

function getCustomerId(job: CustomerJobInput) {
  return job.customerId ?? job.customer_id ?? null;
}

function getInstallDate(job: CustomerJobInput) {
  return job.installDate ?? job.install_date ?? null;
}

function getCompletionDate(job: CustomerJobInput) {
  return job.completionDate ?? job.completion_date ?? null;
}

function getLaterDate(current: string | null, candidate: string | null) {
  if (!candidate) return current;
  if (!current) return candidate;
  return candidate > current ? candidate : current;
}

function getEarlierUpcomingDate(
  current: string | null,
  candidate: string | null,
  today: string
) {
  if (!candidate || candidate < today) return current;
  if (!current) return candidate;
  return candidate < current ? candidate : current;
}

export function summarizeCustomerJobs<T extends CustomerJobInput>(jobs: T[]) {
  const today = new Date().toISOString().slice(0, 10);
  const summaryMap = new Map<string, CustomerJobWorkspaceSummary>();

  jobs.forEach((job) => {
    const customerId = getCustomerId(job);
    if (!customerId) return;

    const summary = summaryMap.get(customerId) ?? {
      customerId,
      totalJobs: 0,
      openJobs: 0,
      closedJobs: 0,
      awaitingMaterialJobs: 0,
      closeoutJobs: 0,
      unassignedJobs: 0,
      nextInstallDate: null,
      lastInstallDate: null,
    };

    summary.totalJobs += 1;

    if (isJobOpen(job)) {
      summary.openJobs += 1;
      summary.nextInstallDate = getEarlierUpcomingDate(
        summary.nextInstallDate,
        getInstallDate(job),
        today
      );
    }

    if (isJobClosed(job)) {
      summary.closedJobs += 1;
    }

    if (needsMaterial(job)) {
      summary.awaitingMaterialJobs += 1;
    }

    if (needsCloseout(job)) {
      summary.closeoutJobs += 1;
    }

    if (isJobOpen(job) && !isJobAssigned(job)) {
      summary.unassignedJobs += 1;
    }

    summary.lastInstallDate = getLaterDate(
      summary.lastInstallDate,
      getCompletionDate(job) ?? getInstallDate(job)
    );

    summaryMap.set(customerId, summary);
  });

  return summaryMap;
}
