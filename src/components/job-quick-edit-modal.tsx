"use client";

import type { ReactNode } from "react";
import AddressAutocompleteField from "@/components/address-autocomplete-field";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { Field, ToggleCard } from "@/components/job-workspace-ui";
import { formatAddressSelectionForSingleField } from "@/lib/address-autocomplete";
import { cleanDisplayValue } from "@/lib/job-workflow";
import {
  ARRIVAL_WINDOW_OPTIONS,
  type InstallerOption,
  type JobQuickEditTarget,
} from "@/lib/job-detail-page-helpers";
import { MANUAL_LABOR_PREFIX } from "@/lib/job-material-editor";

const jobModalControlClassName =
  "w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)] disabled:bg-[var(--panel-alt)]";

type JobQuickEditModalProps = {
  arrivalWindow: string;
  customerName: string;
  customerPhone: string;
  floorPrepDetails: string;
  floorPrepRequired: boolean;
  furnitureDetails: string;
  furnitureRequired: boolean;
  jobType: string;
  jobValueLabel: string;
  openBalanceLabel: string;
  installAddress: string;
  installDate: string;
  installerId: string;
  installerInstructions: string;
  installers: InstallerOption[];
  materialLocation: string;
  materialReceived: boolean;
  notes: string;
  ripHaulQuantity: string;
  ripHaulRequired: boolean;
  saving: boolean;
  target: JobQuickEditTarget;
  visibleInstallerInstructions: string;
  onArrivalWindowChange: (value: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
  onCustomerNameChange: (value: string) => void;
  onCustomerPhoneChange: (value: string) => void;
  onEditFinancials: () => void;
  onFloorPrepDetailsChange: (value: string) => void;
  onFloorPrepRequiredChange: (value: boolean) => void;
  onFurnitureDetailsChange: (value: string) => void;
  onFurnitureRequiredChange: (value: boolean) => void;
  onInstallAddressChange: (value: string) => void;
  onInstallDateChange: (value: string) => void;
  onInstallerChange: (value: string) => void;
  onInstallerInstructionsChange: (value: string) => void;
  onJobTypeChange: (value: string) => void;
  onMaterialLocationChange: (value: string) => void;
  onMaterialReceivedChange: (value: boolean) => void;
  onNotesChange: (value: string) => void;
  onRipHaulQuantityChange: (value: string) => void;
  onRipHaulRequiredChange: (value: boolean) => void;
};

function getQuickEditTitle(target: JobQuickEditTarget) {
  if (target === "job") return "Edit Job";
  if (target === "install_address") return "Update Install Address";
  if (target === "install_date") return "Update Install Date";
  if (target === "arrival_window") return "Update Arrival Window";
  if (target === "installer") return "Update Installer";
  if (target === "rip_haul") return "Edit Rip / Haul";
  if (target === "furniture") return "Edit Furniture Handling";
  if (target === "floor_prep") return "Edit Floor Prep";
  if (target === "labor") return "Update Labor / Scope";
  if (target === "installer_notes") return "Update Installer Notes";
  return "Update Job";
}

export function JobQuickEditModal({
  arrivalWindow,
  customerName,
  customerPhone,
  floorPrepDetails,
  floorPrepRequired,
  furnitureDetails,
  furnitureRequired,
  jobType,
  jobValueLabel,
  openBalanceLabel,
  installAddress,
  installDate,
  installerId,
  installerInstructions,
  installers,
  materialLocation,
  materialReceived,
  notes,
  ripHaulQuantity,
  ripHaulRequired,
  saving,
  target,
  visibleInstallerInstructions,
  onArrivalWindowChange,
  onCancel,
  onConfirm,
  onCustomerNameChange,
  onCustomerPhoneChange,
  onEditFinancials,
  onFloorPrepDetailsChange,
  onFloorPrepRequiredChange,
  onFurnitureDetailsChange,
  onFurnitureRequiredChange,
  onInstallAddressChange,
  onInstallDateChange,
  onInstallerChange,
  onInstallerInstructionsChange,
  onJobTypeChange,
  onMaterialLocationChange,
  onMaterialReceivedChange,
  onNotesChange,
  onRipHaulQuantityChange,
  onRipHaulRequiredChange,
}: JobQuickEditModalProps) {
  let body: ReactNode = null;

  if (target === "job") {
    body = (
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="space-y-3 border border-[var(--line-soft)] bg-white p-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Customer
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name">
              <input
                value={customerName}
                onChange={(event) => onCustomerNameChange(event.target.value)}
                className={jobModalControlClassName}
                autoFocus
              />
            </Field>
            <Field label="Phone">
              <input
                value={customerPhone}
                onChange={(event) => onCustomerPhoneChange(event.target.value)}
                className={jobModalControlClassName}
              />
            </Field>
          </div>
          <Field label="Install Address">
            <AddressAutocompleteField
              id="job-full-edit-install-address"
              value={installAddress}
              onChange={onInstallAddressChange}
              onAddressSelect={(selection) => {
                onInstallAddressChange(formatAddressSelectionForSingleField(selection));
              }}
              inputClassName={jobModalControlClassName}
              placeholder="Start typing the jobsite address"
            />
          </Field>
        </section>

        <section className="space-y-3 border border-[var(--line-soft)] bg-white p-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Schedule
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Install Date">
              <input
                type="date"
                value={installDate}
                onChange={(event) => onInstallDateChange(event.target.value)}
                className={jobModalControlClassName}
              />
            </Field>
            <Field label="Arrival Window">
              <select
                value={arrivalWindow}
                onChange={(event) => onArrivalWindowChange(event.target.value)}
                className={jobModalControlClassName}
              >
                {ARRIVAL_WINDOW_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option || "Select arrival window"}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Installer">
            <select
              value={installerId}
              onChange={(event) => onInstallerChange(event.target.value)}
              className={jobModalControlClassName}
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
        </section>

        <section className="space-y-3 border border-[var(--line-soft)] bg-white p-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Job Basics
          </div>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
            <Field label="Parent Job Type">
              <input
                value={jobType}
                onChange={(event) => onJobTypeChange(event.target.value)}
                className={jobModalControlClassName}
              />
            </Field>
            <ToggleCard
              checked={materialReceived}
              onChange={onMaterialReceivedChange}
              label="Material Received"
            />
          </div>
          <Field label="Material Location">
            <input
              value={materialLocation}
              onChange={(event) => onMaterialLocationChange(event.target.value)}
              className={jobModalControlClassName}
              placeholder="Warehouse, onsite, vendor, etc."
            />
          </Field>
          <Field label="Notes">
            <textarea
              rows={4}
              value={notes}
              onChange={(event) => onNotesChange(event.target.value)}
              className={jobModalControlClassName}
            />
          </Field>
        </section>

        <section className="space-y-3 border border-[var(--line-soft)] bg-white p-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Financials
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Job Value
              </div>
              <div className="mt-1 text-lg font-semibold text-[var(--ink-strong)]">{jobValueLabel}</div>
            </div>
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Balance
              </div>
              <div className="mt-1 text-lg font-semibold text-[var(--ink-strong)]">{openBalanceLabel}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onEditFinancials}
            disabled={saving}
            className="ops-action-link px-3 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Edit Financials
          </button>
        </section>
      </div>
    );
  } else if (target === "install_address") {
    body = (
      <Field label="Install Address">
        <AddressAutocompleteField
          id="job-quick-install-address"
          value={installAddress}
          onChange={onInstallAddressChange}
          onAddressSelect={(selection) => {
            onInstallAddressChange(formatAddressSelectionForSingleField(selection));
          }}
          inputClassName={jobModalControlClassName}
          placeholder="Start typing the jobsite address"
        />
      </Field>
    );
  } else if (target === "install_date") {
    body = (
      <Field label="Install Date">
        <input
          type="date"
          value={installDate}
          onChange={(event) => onInstallDateChange(event.target.value)}
          className={jobModalControlClassName}
          autoFocus
        />
      </Field>
    );
  } else if (target === "arrival_window") {
    body = (
      <Field label="Arrival Window">
        <select
          value={arrivalWindow}
          onChange={(event) => onArrivalWindowChange(event.target.value)}
          className={jobModalControlClassName}
          autoFocus
        >
          {ARRIVAL_WINDOW_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option || "Select arrival window"}
            </option>
          ))}
        </select>
      </Field>
    );
  } else if (target === "installer") {
    body = (
      <Field label="Installer">
        <select
          value={installerId}
          onChange={(event) => onInstallerChange(event.target.value)}
          className={jobModalControlClassName}
          autoFocus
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
    );
  } else if (target === "rip_haul") {
    body = (
      <div className="space-y-4">
        <ToggleCard
          checked={ripHaulRequired}
          onChange={(value) => {
            onRipHaulRequiredChange(value);
            if (!value) onRipHaulQuantityChange("");
          }}
          label="Rip / Haul"
        />
        {ripHaulRequired ? (
          <Field label="Rip / Haul Quantity">
            <input
              value={ripHaulQuantity}
              onChange={(event) => onRipHaulQuantityChange(event.target.value)}
              className={jobModalControlClassName}
              autoFocus
            />
          </Field>
        ) : null}
      </div>
    );
  } else if (target === "furniture") {
    body = (
      <div className="space-y-4">
        <ToggleCard
          checked={furnitureRequired}
          onChange={(value) => {
            onFurnitureRequiredChange(value);
            if (!value) onFurnitureDetailsChange("");
          }}
          label="Furniture Handling"
        />
        {furnitureRequired ? (
          <Field label="Furniture Details / Quantity">
            <input
              value={furnitureDetails}
              onChange={(event) => onFurnitureDetailsChange(event.target.value)}
              className={jobModalControlClassName}
              autoFocus
            />
          </Field>
        ) : null}
      </div>
    );
  } else if (target === "floor_prep") {
    body = (
      <div className="space-y-4">
        <ToggleCard
          checked={floorPrepRequired}
          onChange={(value) => {
            onFloorPrepRequiredChange(value);
            if (!value) onFloorPrepDetailsChange("");
          }}
          label="Floor Prep"
        />
        {floorPrepRequired ? (
          <Field label="Floor Prep Details">
            <textarea
              rows={4}
              value={floorPrepDetails}
              onChange={(event) => onFloorPrepDetailsChange(event.target.value)}
              className={jobModalControlClassName}
              autoFocus
            />
          </Field>
        ) : null}
      </div>
    );
  } else if (target === "labor") {
    body = (
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3">
          <ToggleCard
            checked={ripHaulRequired}
            onChange={(value) => {
              onRipHaulRequiredChange(value);
              if (!value) onRipHaulQuantityChange("");
            }}
            label="Rip / Haul"
          />
          <ToggleCard
            checked={furnitureRequired}
            onChange={(value) => {
              onFurnitureRequiredChange(value);
              if (!value) onFurnitureDetailsChange("");
            }}
            label="Furniture Handling"
          />
          <ToggleCard
            checked={floorPrepRequired}
            onChange={(value) => {
              onFloorPrepRequiredChange(value);
              if (!value) onFloorPrepDetailsChange("");
            }}
            label="Floor Prep"
          />
        </div>
        {ripHaulRequired ? (
          <Field label="Rip / Haul Quantity">
            <input
              value={ripHaulQuantity}
              onChange={(event) => onRipHaulQuantityChange(event.target.value)}
              className={jobModalControlClassName}
              autoFocus
            />
          </Field>
        ) : null}
        {furnitureRequired ? (
          <Field label="Furniture Details / Quantity">
            <input
              value={furnitureDetails}
              onChange={(event) => onFurnitureDetailsChange(event.target.value)}
              className={jobModalControlClassName}
            />
          </Field>
        ) : null}
        {floorPrepRequired ? (
          <Field label="Floor Prep Details">
            <textarea
              rows={4}
              value={floorPrepDetails}
              onChange={(event) => onFloorPrepDetailsChange(event.target.value)}
              className={jobModalControlClassName}
            />
          </Field>
        ) : null}
      </div>
    );
  } else if (target === "installer_notes") {
    body = (
      <Field label="Installer Notes">
        <textarea
          rows={7}
          value={visibleInstallerInstructions}
          onChange={(event) => {
            const laborLines = installerInstructions
              .split(/\r?\n/)
              .filter((line) => line.trim().toLowerCase().startsWith(MANUAL_LABOR_PREFIX.toLowerCase()));
            onInstallerInstructionsChange(
              [...laborLines, event.target.value].filter((line) => cleanDisplayValue(line)).join("\n")
            );
          }}
          className={jobModalControlClassName}
          autoFocus
        />
      </Field>
    );
  }

  return (
    <OperationalDrilldownModal
      eyebrow="Job Workspace"
      title={getQuickEditTitle(target)}
      body={<div className="space-y-4">{body}</div>}
      confirmLabel="Save"
      busyLabel="Saving..."
      busy={saving}
      tone="primary"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
