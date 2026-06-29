"use client";

import type { FormEvent } from "react";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import {
  SalesLeadActivitySection,
  SalesLeadAppointmentsSection,
} from "@/components/sales-lead-touchpoint-sections";
import {
  type SalesActivityType,
  type SalesAppointment,
  type SalesAppointmentType,
  type SalesLead,
  type SalesLeadActivity,
  type SalesLeadDocument,
} from "@/lib/sales-workspace";

type SalesLeadTouchpointsModalProps = {
  lead: SalesLead;
  appointments: SalesAppointment[];
  documents: SalesLeadDocument[];
  activities: SalesLeadActivity[];
  nowSnapshot: number;
  savingAppointment: boolean;
  savingActivity: boolean;
  uploadingFloorPlanFor: string | null;
  editingAppointmentId: string | null;
  newAppointmentType: SalesAppointmentType;
  newAppointmentStartsAt: string;
  newAppointmentNotes: string;
  activityType: SalesActivityType;
  activityDate: string;
  activitySummary: string;
  activityNotes: string;
  onClose: () => void;
  onEditAppointment: (appointment: SalesAppointment) => void;
  onUpdateAppointmentStatus: (appointment: SalesAppointment, status: SalesAppointment["status"]) => void;
  onCancelAppointment: (appointment: SalesAppointment) => void;
  onUploadFloorPlan: (appointment: SalesAppointment, file: File | null | undefined) => void;
  onResetAppointmentDraft: () => void;
  onSaveAppointment: (event: FormEvent<HTMLFormElement>) => void;
  onNewAppointmentTypeChange: (type: SalesAppointmentType) => void;
  onNewAppointmentStartsAtChange: (startsAt: string) => void;
  onNewAppointmentNotesChange: (notes: string) => void;
  onAddActivity: (event: FormEvent<HTMLFormElement>) => void;
  onActivityTypeChange: (type: SalesActivityType) => void;
  onActivityDateChange: (date: string) => void;
  onActivitySummaryChange: (summary: string) => void;
  onActivityNotesChange: (notes: string) => void;
  onOpenDocument: (document: SalesLeadDocument) => void;
};

export default function SalesLeadTouchpointsModal({
  lead,
  appointments,
  documents,
  activities,
  nowSnapshot,
  savingAppointment,
  savingActivity,
  uploadingFloorPlanFor,
  editingAppointmentId,
  newAppointmentType,
  newAppointmentStartsAt,
  newAppointmentNotes,
  activityType,
  activityDate,
  activitySummary,
  activityNotes,
  onClose,
  onEditAppointment,
  onUpdateAppointmentStatus,
  onCancelAppointment,
  onUploadFloorPlan,
  onResetAppointmentDraft,
  onSaveAppointment,
  onNewAppointmentTypeChange,
  onNewAppointmentStartsAtChange,
  onNewAppointmentNotesChange,
  onAddActivity,
  onActivityTypeChange,
  onActivityDateChange,
  onActivitySummaryChange,
  onActivityNotesChange,
  onOpenDocument,
}: SalesLeadTouchpointsModalProps) {
  return (
    <OperationalDrilldownModal
      eyebrow="Visits & History"
      title={lead.lead_name}
      onClose={onClose}
      busy={savingAppointment || savingActivity}
      maxWidthClassName="max-w-6xl"
      bodyClassName="p-5"
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <SalesLeadAppointmentsSection
          appointments={appointments}
          documents={documents}
          editingAppointmentId={editingAppointmentId}
          newAppointmentNotes={newAppointmentNotes}
          newAppointmentStartsAt={newAppointmentStartsAt}
          newAppointmentType={newAppointmentType}
          nowSnapshot={nowSnapshot}
          savingAppointment={savingAppointment}
          uploadingFloorPlanFor={uploadingFloorPlanFor}
          onCancelAppointment={onCancelAppointment}
          onEditAppointment={onEditAppointment}
          onNewAppointmentNotesChange={onNewAppointmentNotesChange}
          onNewAppointmentStartsAtChange={onNewAppointmentStartsAtChange}
          onNewAppointmentTypeChange={onNewAppointmentTypeChange}
          onOpenDocument={onOpenDocument}
          onResetAppointmentDraft={onResetAppointmentDraft}
          onSaveAppointment={onSaveAppointment}
          onUpdateAppointmentStatus={onUpdateAppointmentStatus}
          onUploadFloorPlan={onUploadFloorPlan}
        />

        <SalesLeadActivitySection
          activities={activities}
          activityDate={activityDate}
          activityNotes={activityNotes}
          activitySummary={activitySummary}
          activityType={activityType}
          savingActivity={savingActivity}
          onActivityDateChange={onActivityDateChange}
          onActivityNotesChange={onActivityNotesChange}
          onActivitySummaryChange={onActivitySummaryChange}
          onActivityTypeChange={onActivityTypeChange}
          onAddActivity={onAddActivity}
        />
      </div>
    </OperationalDrilldownModal>
  );
}
