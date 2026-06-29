"use client";

export type JobEventRecord = {
  id: string;
  event_type: string;
  event_label: string | null;
  event_payload: Record<string, unknown> | null;
  event_date: string;
  created_at: string;
};

type CompactHistoryGroup = {
  id: string;
  title: string;
  emptyLabel: string;
  items: Array<{
    id: string;
    title: string;
    detail: string;
    date: string;
  }>;
};

export function CompactHistorySection({ group }: { group: CompactHistoryGroup }) {
  return (
    <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
        {group.title}
      </div>
      <div className="mt-3 space-y-3">
        {group.items.length === 0 ? (
          <div className="border border-dashed border-[var(--line-soft)] bg-white px-3 py-2.5 text-sm text-[var(--ink-muted)]">
            {group.emptyLabel}
          </div>
        ) : (
          group.items.map((item) => (
            <div key={item.id} className="border border-white bg-white px-3 py-2.5">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                <div className="text-sm font-semibold text-[var(--ink-strong)]">{item.title}</div>
                <div className="text-xs text-[var(--ink-muted)]">{item.date}</div>
              </div>
              <div className="mt-1 text-sm text-[var(--ink-soft)]">{item.detail}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function buildCompactHistoryGroups(events: JobEventRecord[]): CompactHistoryGroup[] {
  const newestFirst = [...events].sort(
    (a, b) => new Date(b.event_date).getTime() - new Date(a.event_date).getTime()
  );
  const otherEvents = newestFirst.filter((event) => !isKnownHistoryEvent(event));

  return [
    {
      id: "schedule",
      title: "Scheduling",
      emptyLabel: "No scheduling updates recorded.",
      items: newestFirst.filter(isScheduleHistoryEvent).slice(0, 4).map(compactHistoryItem),
    },
    {
      id: "materials",
      title: "Labor / Materials",
      emptyLabel: "No labor or material changes recorded.",
      items: newestFirst.filter(isMaterialHistoryEvent).slice(0, 4).map(compactHistoryItem),
    },
    {
      id: "closeout",
      title: "Calls / Closeout",
      emptyLabel: "No call or closeout updates recorded.",
      items: newestFirst.filter(isCloseoutHistoryEvent).slice(0, 4).map(compactHistoryItem),
    },
    {
      id: "dispatch",
      title: "Arrival / Dispatch",
      emptyLabel: "No dispatch updates recorded.",
      items: newestFirst.filter(isDispatchHistoryEvent).slice(0, 4).map(compactHistoryItem),
    },
    {
      id: "other",
      title: "Other",
      emptyLabel: "No other history recorded.",
      items: otherEvents.slice(0, 4).map(compactHistoryItem),
    },
  ];
}

function compactHistoryItem(event: JobEventRecord) {
  return {
    id: event.id,
    title: event.event_label || event.event_type.replace(/\./g, " "),
    detail: compactHistoryDetail(event),
    date: formatDateTimeLabel(event.event_date),
  };
}

function compactHistoryDetail(event: JobEventRecord) {
  const payload = event.event_payload ?? {};
  const changed = getChangedHistoryFields(event);
  const meaningfulChanges = changed.filter((field) => {
    const fieldName = field.field || "";
    return !["status", "phase", "job_type"].includes(fieldName);
  });
  const changedSummary = (meaningfulChanges.length > 0 ? meaningfulChanges : changed)
    .slice(0, 3)
    .map(formatChangedHistoryField)
    .join(", ");

  if (event.event_type === "job.closed_out") {
    const by = getHistoryPayloadText(event, "closed_out_by");
    const waiver = getHistoryPayloadText(event, "waiver_files");
    const contact = getHistoryPayloadText(event, "customer_surveyed");
    return (
      [
        by ? `Closed by ${by}` : "",
        waiver ? `Waiver files: ${waiver}` : "",
        contact ? `Customer contact: ${contact}` : "",
      ]
        .filter(Boolean)
        .join(" / ") || "Job closed out."
    );
  }

  const preferredKeys = [
    "install_date",
    "arrival_window",
    "installer",
    "route_order",
    "material_location",
    "schedule_date",
    "previous_dispatch_state",
    "scope",
  ];
  const preferredValues = preferredKeys
    .map((key) => {
      const value = payload[key];
      return value === undefined ? "" : `${formatHistoryLabel(key)}: ${formatHistoryValue(value)}`;
    })
    .filter(Boolean);

  if (preferredValues.length > 0) return preferredValues.slice(0, 3).join(" / ");
  if (changedSummary) return changedSummary;

  return getHistoryPayloadText(event, "scopeLabel") || getHistoryPayloadText(event, "scope") || "Updated.";
}

function formatChangedHistoryField(field: { field?: string; previous?: string; next?: string }) {
  const label = formatHistoryLabel(field.field || "field");
  const previous = formatHistoryValue(field.previous);
  const next = formatHistoryValue(field.next);

  if (previous === next) return label;
  return `${label}: ${previous} -> ${next}`;
}

function getChangedHistoryFields(event: JobEventRecord) {
  const changedFields = event.event_payload?.changed_fields;

  return Array.isArray(changedFields)
    ? (changedFields as Array<{ field?: string; previous?: string; next?: string }>)
    : [];
}

function eventHasChangedField(event: JobEventRecord, fields: string[]) {
  const fieldSet = new Set(fields);
  return getChangedHistoryFields(event).some((field) => field.field && fieldSet.has(field.field));
}

function isScheduleHistoryEvent(event: JobEventRecord) {
  return (
    event.event_type.includes("schedule") ||
    eventHasChangedField(event, [
      "install_date",
      "final_install_date",
      "arrival_window",
      "installer",
      "route_order",
    ])
  );
}

function isMaterialHistoryEvent(event: JobEventRecord) {
  return (
    event.event_type.includes("material") ||
    eventHasChangedField(event, [
      "material_location",
      "material_received",
      "material_type",
      "material_summary",
      "quantity_summary",
      "rip_haul_required",
      "rip_haul_quantity",
      "furniture_required",
      "furniture_details",
      "floor_prep_required",
      "floor_prep_details",
      "installer_instructions",
    ])
  );
}

function isCloseoutHistoryEvent(event: JobEventRecord) {
  return (
    event.event_type.includes("closeout") ||
    event.event_type === "job.closed_out" ||
    eventHasChangedField(event, [
      "closeout_state",
      "closed_out_at",
      "completion_spoke_to_customer",
      "completion_waiver_signed",
      "completion_no_waiver_reason",
    ])
  );
}

function isDispatchHistoryEvent(event: JobEventRecord) {
  return event.event_type.includes("dispatch") || event.event_type.includes("packet");
}

function isKnownHistoryEvent(event: JobEventRecord) {
  return (
    isScheduleHistoryEvent(event) ||
    isMaterialHistoryEvent(event) ||
    isCloseoutHistoryEvent(event) ||
    isDispatchHistoryEvent(event)
  );
}

export function getHistoryPayloadText(event: JobEventRecord, key: string) {
  const value = event.event_payload?.[key];
  if (value === null || value === undefined || value === "") return "";
  return formatHistoryValue(value);
}

function formatHistoryLabel(value: string) {
  const labels: Record<string, string> = {
    arrival_window: "Arrival Window",
    closeout_state: "Closeout",
    closed_out_at: "Closed Out At",
    completion_no_waiver_reason: "No-Waiver Reason",
    completion_spoke_to_customer: "Customer Contact",
    completion_waiver_signed: "Waiver Signed",
    customer_not_ready_note: "Customer Not Ready Note",
    customer_not_ready_until: "Customer Not Ready Until",
    final_install_date: "Final Install Date",
    floor_prep_details: "Floor Prep Details",
    floor_prep_required: "Floor Prep",
    furniture_details: "Furniture Details",
    furniture_required: "Furniture",
    install_date: "Install Date",
    installer: "Installer",
    installer_instructions: "Installer Instructions",
    job_type: "Job Type",
    material_location: "Material Location",
    material_received: "Material Received",
    material_type: "Material Type",
    next_closeout_state: "Next Closeout",
    next_phase: "Next Phase",
    next_status: "Next Status",
    previous_closeout_state: "Previous Closeout",
    previous_phase: "Previous Phase",
    previous_status: "Previous Status",
    rip_haul_quantity: "Rip / Haul Quantity",
    rip_haul_required: "Rip / Haul",
    route_order: "Route Order",
    scopeLabel: "Scope",
    waiver_files: "Waiver Files",
  };

  if (labels[value]) return labels[value];

  return value.replace(/_/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatHistoryValue(value: unknown) {
  if (value === null || value === undefined || value === "") {
    return "Not set";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  return String(value);
}

function formatDateTimeLabel(value: string | null | undefined) {
  if (!value) return "Not set";
  return new Date(value).toLocaleString();
}
