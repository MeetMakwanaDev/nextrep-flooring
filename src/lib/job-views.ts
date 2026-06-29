export const JOB_WORKSPACE_VIEWS = [
  {
    id: "open",
    label: "Open Work Orders",
    description: "Active PO/work-order work across material, scheduling, dispatch, and closeout.",
  },
  {
    id: "awaiting-material",
    label: "Awaiting Material",
    description: "POs waiting on material; received today or earlier moves them to Calls for scheduling.",
  },
  {
    id: "needs-contact",
    label: "Needs Contact",
    description: "Call queue for scheduling, readiness, and follow-up.",
  },
  {
    id: "unassigned",
    label: "Unassigned",
    description: "Open jobs without an installer attached yet.",
  },
  {
    id: "closeout",
    label: "Closeout Needed",
    description: "Installed jobs that still need final office follow-through.",
  },
  {
    id: "all",
    label: "All Jobs",
    description: "Every job in the portal, open and closed.",
  },
  {
    id: "closed",
    label: "Closed",
    description: "Completed or cancelled work that is no longer active.",
  },
] as const;

export type JobWorkspaceView = (typeof JOB_WORKSPACE_VIEWS)[number]["id"];

const JOB_WORKSPACE_VIEW_ALIASES: Record<string, JobWorkspaceView> = {
  all: "all",
  jobs: "all",
  open: "open",
  "all-open": "open",
  "awaiting-material": "awaiting-material",
  "needs-contact": "needs-contact",
  contact: "needs-contact",
  unassigned: "unassigned",
  closeout: "closeout",
  closed: "closed",
  completed: "closed",
};

export function normalizeJobWorkspaceView(
  rawView: string | null | undefined
): JobWorkspaceView {
  if (!rawView) return "open";
  return JOB_WORKSPACE_VIEW_ALIASES[rawView] ?? "open";
}

export function getJobWorkspaceViewMeta(view: JobWorkspaceView) {
  return (
    JOB_WORKSPACE_VIEWS.find((entry) => entry.id === view) ??
    JOB_WORKSPACE_VIEWS[0]
  );
}
