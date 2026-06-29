"use client";

import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { Field } from "@/components/job-workspace-ui";
import {
  ADD_PO_MATERIAL_OPTIONS,
  ARRIVAL_WINDOW_OPTIONS,
  JOB_ACTIVITY_TYPE_OPTIONS,
  LABOR_UNIT_OPTIONS,
  type InstallerOption,
} from "@/lib/job-detail-page-helpers";
import { getLaborPoMaterialLabel } from "@/lib/job-po";

export { JobPoManageModal, type JobPoManageTarget } from "@/components/job-po-manage-modal";

const poControlClassName =
  "w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)] disabled:bg-[var(--panel-alt)]";

const poPanelClassName = "border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5";

const poSectionLabelClassName =
  "text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]";

type JobAddPoModalProps = {
  canWork: boolean;
  installers: InstallerOption[];
  label: string;
  material: string;
  notes: string;
  previewNumber: string;
  saving: boolean;
  scheduleDate: string;
  selectedInstallerId: string;
  supportsJobPos: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onInstallerChange: (value: string) => void;
  onLabelChange: (value: string) => void;
  onMaterialChange: (value: string) => void;
  onNotesChange: (value: string) => void;
  onScheduleDateChange: (value: string) => void;
};

export function JobAddPoModal({
  canWork,
  installers,
  label,
  material,
  notes,
  previewNumber,
  saving,
  scheduleDate,
  selectedInstallerId,
  supportsJobPos,
  onClose,
  onConfirm,
  onInstallerChange,
  onLabelChange,
  onMaterialChange,
  onNotesChange,
  onScheduleDateChange,
}: JobAddPoModalProps) {
  return (
    <OperationalDrilldownModal
      eyebrow="Work Order"
      title="Add PO"
      body={
        <div className="space-y-4">
          <div className={poPanelClassName}>
            <div className={poSectionLabelClassName}>New PO</div>
            <div className="mt-1 text-base font-semibold text-[var(--ink-strong)]">{previewNumber}</div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="PO Type / Material">
              <select
                value={material}
                onChange={(event) => onMaterialChange(event.target.value)}
                className={poControlClassName}
                autoFocus
              >
                {ADD_PO_MATERIAL_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Label">
              <input
                value={label}
                onChange={(event) => onLabelChange(event.target.value)}
                className={poControlClassName}
                placeholder={getLaborPoMaterialLabel(material)}
              />
            </Field>
            <Field label="Schedule Date">
              <input
                type="date"
                value={scheduleDate}
                onChange={(event) => onScheduleDateChange(event.target.value)}
                className={poControlClassName}
              />
            </Field>
            <Field label="Installer">
              <select
                value={selectedInstallerId}
                onChange={(event) => onInstallerChange(event.target.value)}
                className={poControlClassName}
              >
                <option value="">Unassigned</option>
                {installers.map((installer) => (
                  <option key={installer.id} value={installer.id}>
                    {installer.name || "Unnamed"}
                    {installer.company ? ` - ${installer.company}` : ""}
                  </option>
                ))}
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field label="PO Notes">
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(event) => onNotesChange(event.target.value)}
                  className={poControlClassName}
                  placeholder="Optional internal PO note"
                />
              </Field>
            </div>
          </div>
        </div>
      }
      confirmLabel="Add PO"
      busyLabel="Adding..."
      busy={saving}
      tone="primary"
      confirmDisabled={!canWork || !supportsJobPos}
      onCancel={onClose}
      onConfirm={onConfirm}
    />
  );
}

type JobEditPoModalProps = {
  arrivalWindow: string;
  canWork: boolean;
  installers: InstallerOption[];
  label: string;
  material: string;
  notes: string;
  poNumber: string;
  saving: boolean;
  scheduleDate: string;
  selectedInstallerId: string;
  supportsJobPos: boolean;
  onArrivalWindowChange: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
  onInstallerChange: (value: string) => void;
  onLabelChange: (value: string) => void;
  onNotesChange: (value: string) => void;
  onScheduleDateChange: (value: string) => void;
};

export function JobEditPoModal({
  arrivalWindow,
  canWork,
  installers,
  label,
  material,
  notes,
  poNumber,
  saving,
  scheduleDate,
  selectedInstallerId,
  supportsJobPos,
  onArrivalWindowChange,
  onClose,
  onConfirm,
  onInstallerChange,
  onLabelChange,
  onNotesChange,
  onScheduleDateChange,
}: JobEditPoModalProps) {
  return (
    <OperationalDrilldownModal
      eyebrow="Work Order"
      title={`Edit ${poNumber}`}
      body={
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div className={poPanelClassName}>
              <div className={poSectionLabelClassName}>PO Number</div>
              <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">{poNumber}</div>
            </div>
            <div className={poPanelClassName}>
              <div className={poSectionLabelClassName}>PO Type</div>
              <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">
                {getLaborPoMaterialLabel(material)}
              </div>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Display Label">
              <input
                value={label}
                onChange={(event) => onLabelChange(event.target.value)}
                className={poControlClassName}
                placeholder={getLaborPoMaterialLabel(material)}
                autoFocus
              />
            </Field>
            <Field label="Schedule Date">
              <input
                type="date"
                value={scheduleDate}
                onChange={(event) => onScheduleDateChange(event.target.value)}
                className={poControlClassName}
              />
            </Field>
            <Field label="Installer / Office">
              <select
                value={selectedInstallerId}
                onChange={(event) => onInstallerChange(event.target.value)}
                className={poControlClassName}
              >
                <option value="">Unassigned / Office</option>
                {installers.map((installer) => (
                  <option key={installer.id} value={installer.id}>
                    {installer.name || "Unnamed"}
                    {installer.company ? ` - ${installer.company}` : ""}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Arrival Window">
              <select
                value={arrivalWindow}
                onChange={(event) => onArrivalWindowChange(event.target.value)}
                className={poControlClassName}
              >
                {ARRIVAL_WINDOW_OPTIONS.map((option) => (
                  <option key={option || "none"} value={option}>
                    {option || "No window"}
                  </option>
                ))}
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field label="PO Notes">
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(event) => onNotesChange(event.target.value)}
                  className={poControlClassName}
                  placeholder="Optional internal PO note"
                />
              </Field>
            </div>
          </div>
        </div>
      }
      confirmLabel="Update PO"
      busyLabel="Saving..."
      busy={saving}
      tone="primary"
      confirmDisabled={!canWork || !supportsJobPos}
      onCancel={onClose}
      onConfirm={onConfirm}
    />
  );
}

type JobServicePoSourceOption = {
  poNumber: string;
};

type JobServicePoModalProps = {
  arrivalWindow: string;
  details: string;
  installers: InstallerOption[];
  quantity: string;
  scheduleDate: string;
  saving: boolean;
  selectedInstallerId: string;
  selectedSourcePoNumber: string;
  servicePoNumber: string;
  serviceType: string;
  sourcePoSections: JobServicePoSourceOption[];
  unit: string;
  onClose: () => void;
  onConfirm: () => void;
  onArrivalWindowChange: (value: string) => void;
  onDetailsChange: (value: string) => void;
  onInstallerChange: (value: string) => void;
  onQuantityChange: (value: string) => void;
  onScheduleDateChange: (value: string) => void;
  onServiceTypeChange: (value: string) => void;
  onSourcePoChange: (value: string) => void;
  onUnitChange: (value: string) => void;
};

export function JobServicePoModal({
  arrivalWindow,
  details,
  installers,
  quantity,
  scheduleDate,
  saving,
  selectedInstallerId,
  selectedSourcePoNumber,
  servicePoNumber,
  serviceType,
  sourcePoSections,
  unit,
  onClose,
  onConfirm,
  onArrivalWindowChange,
  onDetailsChange,
  onInstallerChange,
  onQuantityChange,
  onScheduleDateChange,
  onServiceTypeChange,
  onSourcePoChange,
  onUnitChange,
}: JobServicePoModalProps) {
  return (
    <OperationalDrilldownModal
      eyebrow="Job Activity"
      title={`Create Activity ${servicePoNumber}`}
      body={
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {sourcePoSections.length > 1 ? (
              <Field label="Activity For">
                <select
                  value={selectedSourcePoNumber}
                  onChange={(event) => onSourcePoChange(event.target.value)}
                  className={poControlClassName}
                  autoFocus
                >
                  {sourcePoSections.map((section) => (
                    <option key={section.poNumber} value={section.poNumber}>
                      {section.poNumber}
                    </option>
                  ))}
                </select>
              </Field>
            ) : selectedSourcePoNumber ? (
              <div className={poPanelClassName}>
                <div className={poSectionLabelClassName}>Activity For</div>
                <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">{selectedSourcePoNumber}</div>
              </div>
            ) : null}
            <Field label="Activity Type">
              <select
                value={serviceType}
                onChange={(event) => onServiceTypeChange(event.target.value)}
                className={poControlClassName}
                autoFocus={sourcePoSections.length <= 1}
              >
                {JOB_ACTIVITY_TYPE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Schedule Date">
              <input
                type="date"
                value={scheduleDate}
                onChange={(event) => onScheduleDateChange(event.target.value)}
                className={poControlClassName}
              />
            </Field>
            <Field label="Installer / Office">
              <select
                value={selectedInstallerId}
                onChange={(event) => onInstallerChange(event.target.value)}
                className={poControlClassName}
              >
                <option value="">Office / Unassigned</option>
                {installers.map((installer) => (
                  <option key={installer.id} value={installer.id}>
                    {installer.name || "Unnamed"}
                    {installer.company ? ` - ${installer.company}` : ""}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Arrival Window">
              <select
                value={arrivalWindow}
                onChange={(event) => onArrivalWindowChange(event.target.value)}
                className={poControlClassName}
              >
                {ARRIVAL_WINDOW_OPTIONS.map((option) => (
                  <option key={option || "none"} value={option}>
                    {option || "No window"}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Quantity">
              <input
                type="number"
                step="0.25"
                value={quantity}
                onChange={(event) => onQuantityChange(event.target.value)}
                className={poControlClassName}
              />
            </Field>
            <Field label="Unit">
              <select
                value={unit}
                onChange={(event) => onUnitChange(event.target.value)}
                className={poControlClassName}
              >
                {LABOR_UNIT_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field label="Activity Description">
                <textarea
                  rows={3}
                  value={details}
                  onChange={(event) => onDetailsChange(event.target.value)}
                  className={poControlClassName}
                  placeholder="Short intent for work order pages, schedules, packets, and printouts"
                />
              </Field>
            </div>
          </div>
        </div>
      }
      confirmLabel="Create Activity"
      busyLabel="Creating..."
      busy={saving}
      tone="primary"
      onCancel={onClose}
      onConfirm={onConfirm}
    />
  );
}
