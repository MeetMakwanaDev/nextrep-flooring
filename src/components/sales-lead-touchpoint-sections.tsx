import type { FormEvent } from "react";
import { Field } from "@/components/sales-page-ui";
import {
  SALES_ACTIVITY_TYPES,
  SALES_APPOINTMENT_TYPES,
  type SalesActivityType,
  type SalesAppointment,
  type SalesAppointmentType,
  type SalesLeadActivity,
  type SalesLeadDocument,
} from "@/lib/sales-workspace";
import {
  formatTimeLabel,
  getSalesActivityTypeLabel,
  getSalesAppointmentOptionLabel,
  getSalesAppointmentTypeLabel,
} from "@/lib/sales-page-helpers";

const touchpointInputClassName =
  "w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white";

export function SalesLeadAppointmentsSection({
  appointments,
  documents,
  editingAppointmentId,
  newAppointmentNotes,
  newAppointmentStartsAt,
  newAppointmentType,
  nowSnapshot,
  savingAppointment,
  uploadingFloorPlanFor,
  onCancelAppointment,
  onEditAppointment,
  onNewAppointmentNotesChange,
  onNewAppointmentStartsAtChange,
  onNewAppointmentTypeChange,
  onOpenDocument,
  onResetAppointmentDraft,
  onSaveAppointment,
  onUpdateAppointmentStatus,
  onUploadFloorPlan,
}: {
  appointments: SalesAppointment[];
  documents: SalesLeadDocument[];
  editingAppointmentId: string | null;
  newAppointmentNotes: string;
  newAppointmentStartsAt: string;
  newAppointmentType: SalesAppointmentType;
  nowSnapshot: number;
  savingAppointment: boolean;
  uploadingFloorPlanFor: string | null;
  onCancelAppointment: (appointment: SalesAppointment) => void;
  onEditAppointment: (appointment: SalesAppointment) => void;
  onNewAppointmentNotesChange: (notes: string) => void;
  onNewAppointmentStartsAtChange: (startsAt: string) => void;
  onNewAppointmentTypeChange: (type: SalesAppointmentType) => void;
  onOpenDocument: (document: SalesLeadDocument) => void;
  onResetAppointmentDraft: () => void;
  onSaveAppointment: (event: FormEvent<HTMLFormElement>) => void;
  onUpdateAppointmentStatus: (appointment: SalesAppointment, status: SalesAppointment["status"]) => void;
  onUploadFloorPlan: (appointment: SalesAppointment, file: File | null | undefined) => void;
}) {
  return (
    <section id="sales-appointments" className="scroll-mt-28 border border-[var(--line-soft)] bg-white p-4">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
        Visits & Follow-Ups
      </div>
      <div className="mt-3 space-y-2">
        {appointments.length === 0 ? (
          <div className="border border-dashed border-[var(--line-strong)] bg-[var(--panel-alt)] px-3 py-2 text-sm text-[var(--ink-muted)]">
            No visits or follow-ups yet.
          </div>
        ) : (
          appointments.map((appointment) => {
            const floorPlans = documents.filter((document) => document.appointment_id === appointment.id);
            const appointmentOverdue =
              appointment.status === "Scheduled" &&
              new Date(appointment.starts_at).getTime() < nowSnapshot;

            return (
              <div
                key={appointment.id}
                className={`border px-3 py-2 ${
                  appointmentOverdue
                    ? "border-slate-300 bg-slate-50"
                    : editingAppointmentId === appointment.id
                      ? "border-[var(--line-soft)] bg-white"
                      : "border-[var(--line-soft)] bg-[var(--panel-alt)]"
                }`}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="font-semibold text-[var(--ink-strong)]">
                      {getSalesAppointmentTypeLabel(appointment.appointment_type)} / {formatTimeLabel(appointment.starts_at)}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs text-[var(--ink-muted)]">
                      <span>
                        {new Date(appointment.starts_at).toLocaleDateString()} / {appointment.status}
                      </span>
                      {appointmentOverdue && (
                        <span className="font-semibold uppercase tracking-[0.1em] text-slate-700">
                          Overdue
                        </span>
                      )}
                    </div>
                    {appointment.notes && (
                      <div className="mt-2 text-sm text-[var(--ink-soft)]">{appointment.notes}</div>
                    )}
                  </div>
                  {appointment.status === "Scheduled" && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onEditAppointment(appointment)}
                        disabled={savingAppointment}
                        className="border border-[var(--line-soft)] bg-white px-2 py-1 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateAppointmentStatus(appointment, "Complete")}
                        disabled={savingAppointment}
                        className="border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-[var(--ink-soft)] hover:border-slate-500 disabled:opacity-50"
                      >
                        Complete
                      </button>
                      <button
                        type="button"
                        onClick={() => onCancelAppointment(appointment)}
                        disabled={savingAppointment}
                        className="border border-[var(--line-soft)] bg-white px-2 py-1 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
                {appointment.appointment_type === "Measure" && (
                  <div className="mt-3 border-t border-[var(--line-soft)] pt-3">
                    <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                      Floor Plans
                    </div>
                    <div className="mt-2 space-y-1">
                      {floorPlans.length === 0 ? (
                        <div className="text-sm text-[var(--ink-muted)]">No floor plan uploaded yet.</div>
                      ) : (
                        floorPlans.map((document) => (
                          <button
                            key={document.id}
                            type="button"
                            onClick={() => onOpenDocument(document)}
                            className="block text-left text-sm font-medium text-[var(--accent-dark)] underline-offset-2 hover:underline"
                          >
                            {document.file_name}
                          </button>
                        ))
                      )}
                    </div>
                    <label className="mt-3 inline-flex cursor-pointer border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]">
                      {uploadingFloorPlanFor === appointment.id ? "Uploading..." : "Upload Floor Plan"}
                      <input
                        type="file"
                        accept=".pdf,image/png,image/jpeg"
                        disabled={uploadingFloorPlanFor === appointment.id}
                        onChange={(event) => {
                          onUploadFloorPlan(appointment, event.target.files?.[0]);
                          event.target.value = "";
                        }}
                        className="sr-only"
                      />
                    </label>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <form
        id="sales-appointment-form"
        onSubmit={onSaveAppointment}
        className="mt-4 scroll-mt-28 border border-[var(--line-soft)] bg-white p-4"
      >
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            {editingAppointmentId ? "Edit Visit / Follow-Up" : "Add Visit / Follow-Up"}
          </div>
          {editingAppointmentId && (
            <button
              type="button"
              onClick={onResetAppointmentDraft}
              disabled={savingAppointment}
              className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
            >
              Cancel Edit
            </button>
          )}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Type">
            <select
              value={newAppointmentType}
              onChange={(event) => onNewAppointmentTypeChange(event.target.value as SalesAppointmentType)}
              className={touchpointInputClassName}
            >
              {SALES_APPOINTMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {getSalesAppointmentOptionLabel(type)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="When">
            <input
              type="datetime-local"
              value={newAppointmentStartsAt}
              onChange={(event) => onNewAppointmentStartsAtChange(event.target.value)}
              className={touchpointInputClassName}
            />
          </Field>
          <Field label="Notes" wide>
            <input
              value={newAppointmentNotes}
              onChange={(event) => onNewAppointmentNotesChange(event.target.value)}
              className={touchpointInputClassName}
            />
          </Field>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={savingAppointment}
              className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {savingAppointment ? "Saving..." : editingAppointmentId ? "Update Visit" : "Add Visit / Follow-Up"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

export function SalesLeadActivitySection({
  activities,
  activityDate,
  activityNotes,
  activitySummary,
  activityType,
  savingActivity,
  onActivityDateChange,
  onActivityNotesChange,
  onActivitySummaryChange,
  onActivityTypeChange,
  onAddActivity,
}: {
  activities: SalesLeadActivity[];
  activityDate: string;
  activityNotes: string;
  activitySummary: string;
  activityType: SalesActivityType;
  savingActivity: boolean;
  onActivityDateChange: (date: string) => void;
  onActivityNotesChange: (notes: string) => void;
  onActivitySummaryChange: (summary: string) => void;
  onActivityTypeChange: (type: SalesActivityType) => void;
  onAddActivity: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <section className="border border-[var(--line-soft)] bg-white">
      <details>
        <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-[var(--ink-soft)]">
          <span className="text-[11px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Activity History
          </span>
          <span>{activities.length} saved</span>
        </summary>
        <div className="border-t border-[var(--line-soft)] p-4">
          <div className="mt-3 max-h-[19rem] space-y-2 overflow-y-auto pr-1">
            {activities.length === 0 ? (
              <div className="border border-dashed border-[var(--line-strong)] bg-[var(--panel-alt)] px-3 py-2 text-sm text-[var(--ink-muted)]">
                No activity saved yet.
              </div>
            ) : (
              activities.map((activity) => (
                <div
                  key={activity.id}
                  className="border-l-2 border-[var(--accent-dark)] bg-[var(--panel-alt)] px-3 py-2"
                >
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                    <div className="font-semibold text-[var(--ink-strong)]">
                      {activity.summary || activity.activity_type}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)]">
                      {new Date(activity.activity_date).toLocaleString()}
                    </div>
                  </div>
                  <div className="mt-1 text-xs font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                    {getSalesActivityTypeLabel(activity.activity_type)}
                  </div>
                  {activity.notes && (
                    <div className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--ink-soft)]">
                      {activity.notes}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form onSubmit={onAddActivity} className="mt-4 grid gap-3 md:grid-cols-2">
            <Field label="Action">
              <select
                value={activityType}
                onChange={(event) => onActivityTypeChange(event.target.value as SalesActivityType)}
                className={touchpointInputClassName}
              >
                {SALES_ACTIVITY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {getSalesActivityTypeLabel(type)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="When">
              <input
                type="datetime-local"
                value={activityDate}
                onChange={(event) => onActivityDateChange(event.target.value)}
                className={touchpointInputClassName}
              />
            </Field>
            <Field label="Summary" wide>
              <input
                value={activitySummary}
                onChange={(event) => onActivitySummaryChange(event.target.value)}
                className={touchpointInputClassName}
              />
            </Field>
            <Field label="Detail" wide>
              <textarea
                value={activityNotes}
                onChange={(event) => onActivityNotesChange(event.target.value)}
                rows={3}
                className={touchpointInputClassName}
              />
            </Field>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={savingActivity}
                className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {savingActivity ? "Saving..." : "Add Activity"}
              </button>
            </div>
          </form>
        </div>
      </details>
    </section>
  );
}
