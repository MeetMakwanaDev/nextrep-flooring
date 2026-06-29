"use client";

import ConfirmationModal from "@/components/confirmation-modal";
import { formatWeekEndingReference } from "@/lib/installer-pay";

type InstallerReopenWeekModalProps = {
  busy: boolean;
  weekEnd: string;
  onCancel: () => void;
  onConfirm: () => void;
};

type InstallerDeleteModalProps = {
  busy: boolean;
  confirmPhrase: string;
  confirmText: string;
  installerLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  onConfirmTextChange: (value: string) => void;
};

type InstallerDocumentDeleteModalProps = {
  busy: boolean;
  documentName: string;
  onCancel: () => void;
  onConfirm: () => void;
};

export function InstallerReopenWeekModal({
  busy,
  weekEnd,
  onCancel,
  onConfirm,
}: InstallerReopenWeekModalProps) {
  return (
    <ConfirmationModal
      title="Reopen Weekly Bill"
      body={`${formatWeekEndingReference(
        weekEnd
      )} will move exported pay rows back to Ready so the week can be changed and exported again. This is the intentional path for correcting a weekly bill instead of creating a duplicate check.`}
      confirmLabel="Reopen Week"
      busyLabel="Reopening..."
      busy={busy}
      tone="primary"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

export function InstallerDeleteModal({
  busy,
  confirmPhrase,
  confirmText,
  installerLabel,
  onCancel,
  onConfirm,
  onConfirmTextChange,
}: InstallerDeleteModalProps) {
  return (
    <ConfirmationModal
      title="Delete Installer"
      body={`This permanently removes ${installerLabel} and any stored installer files. Installers with linked jobs cannot be deleted from the portal.`}
      confirmLabel="Delete Installer"
      busyLabel="Deleting..."
      confirmPhrase={confirmPhrase}
      confirmText={confirmText}
      busy={busy}
      onConfirmTextChange={onConfirmTextChange}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

export function InstallerDocumentDeleteModal({
  busy,
  documentName,
  onCancel,
  onConfirm,
}: InstallerDocumentDeleteModalProps) {
  return (
    <ConfirmationModal
      title="Delete Installer Document"
      body={`Remove ${documentName} from this installer record?`}
      confirmLabel="Delete Document"
      busyLabel="Deleting..."
      busy={busy}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
