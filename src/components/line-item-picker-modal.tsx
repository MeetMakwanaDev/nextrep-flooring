"use client";

import { useMemo, useState } from "react";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import {
  RATE_BOOK_LINE_GROUPS,
  RATE_BOOK_LINE_ITEM_CATALOG,
  type RateBookLineCatalogItem,
} from "@/lib/rate-book-line-catalog";
import { cleanDisplayValue } from "@/lib/job-workflow";

export type PickedLineItem = RateBookLineCatalogItem & {
  pickerQuantity?: string;
  pickerNotes?: string;
};

type LineItemPickerModalProps = {
  title: string;
  subtitle?: string;
  addLabel?: string;
  items?: RateBookLineCatalogItem[];
  busy?: boolean;
  onClose: () => void;
  onAdd: (items: PickedLineItem[]) => void;
  onMaterialOnlySale?: () => void;
};

function matchesSearch(item: RateBookLineCatalogItem, search: string) {
  const query = cleanDisplayValue(search).toLowerCase();
  if (!query) return true;

  return [
    item.materialLabel,
    item.group,
    item.unit,
    item.notes,
    ...item.aliases,
  ]
    .join(" ")
    .toLowerCase()
    .includes(query);
}

function parsePickerQuantity(value: string | null | undefined) {
  const cleaned = cleanDisplayValue(value);
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function isCustomWorkItem(item: RateBookLineCatalogItem) {
  const text = [item.materialLabel, item.group, item.notes, ...item.aliases]
    .join(" ")
    .toLowerCase();
  return text.includes("custom work") || item.group.toLowerCase() === "custom";
}

function formatLineCount(count: number) {
  return `${count} line${count === 1 ? "" : "s"}`;
}

export default function LineItemPickerModal({
  title,
  subtitle,
  addLabel = "Add Selected Lines",
  items,
  busy = false,
  onClose,
  onAdd,
  onMaterialOnlySale,
}: LineItemPickerModalProps) {
  const [search, setSearch] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [customNotes, setCustomNotes] = useState<Record<string, string>>({});
  const [customNoteOpenKeys, setCustomNoteOpenKeys] = useState<Set<string>>(() => new Set());
  const catalogItems = items ?? RATE_BOOK_LINE_ITEM_CATALOG;

  const visibleItemsByGroup = useMemo(() => {
    return RATE_BOOK_LINE_GROUPS.map((group) => ({
      group,
      items: catalogItems
        .filter((item) => item.group === group && matchesSearch(item, search))
        .sort((left, right) => left.materialLabel.localeCompare(right.materialLabel)),
    })).filter((section) => section.items.length > 0);
  }, [catalogItems, search]);

  const selectedItems = useMemo<PickedLineItem[]>(
    () =>
      catalogItems
        .filter((item) => selectedKeys.has(item.materialKey))
        .map((item) => ({
          ...item,
          notes: cleanDisplayValue(customNotes[item.materialKey]) || item.notes,
          pickerQuantity: cleanDisplayValue(quantities[item.materialKey]),
          pickerNotes: cleanDisplayValue(customNotes[item.materialKey]),
        })),
    [catalogItems, customNotes, quantities, selectedKeys]
  );
  const missingQuantityCount = selectedItems.filter((item) => {
    if (isCustomWorkItem(item) && cleanDisplayValue(item.pickerNotes)) return false;
    return parsePickerQuantity(item.pickerQuantity) === null;
  }).length;
  const addButtonLabel =
    selectedItems.length === 0
      ? "Select Lines"
      : missingQuantityCount > 0
        ? `Enter Qty for ${formatLineCount(missingQuantityCount)}`
        : selectedItems.length === 1
          ? addLabel
          : `Add ${formatLineCount(selectedItems.length)}`;

  function toggleItem(materialKey: string) {
    setSelectedKeys((current) => {
      const next = new Set(current);
      if (next.has(materialKey)) {
        next.delete(materialKey);
      } else {
        next.add(materialKey);
      }
      return next;
    });
  }

  return (
    <OperationalDrilldownModal
      eyebrow="Work Line Picker"
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      busy={busy}
      maxWidthClassName="max-w-5xl"
      bodyClassName="p-4"
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-[var(--ink-muted)]">
            <span>{formatLineCount(selectedItems.length)} selected</span>
            {missingQuantityCount > 0 ? (
              <span className="border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-amber-800">
                {missingQuantityCount} qty needed
              </span>
            ) : selectedItems.length > 0 ? (
              <span className="border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-emerald-800">
                Ready
              </span>
            ) : null}
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onAdd(selectedItems)}
              title={addLabel}
              disabled={busy || selectedItems.length === 0 || missingQuantityCount > 0}
              className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {addButtonLabel}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {onMaterialOnlySale ? (
          <button
            type="button"
            onClick={onMaterialOnlySale}
            disabled={busy}
            className="w-full border border-blue-200 bg-blue-50 px-4 py-3 text-left transition hover:border-blue-300 hover:bg-blue-100/60 disabled:opacity-50"
          >
            <span className="block text-sm font-semibold text-blue-950">
              Material-only sale / supply-only PO
            </span>
            <span className="mt-1 block text-xs leading-5 text-blue-900">
              Use when Next Step is selling or supplying material without install labor. This creates a material PO path and stays out of installer production totals.
            </span>
          </button>
        ) : null}

        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="min-h-[44px] flex-1 border border-[var(--line-soft)] bg-white px-4 py-2 text-sm outline-none transition placeholder:text-[var(--ink-muted)] focus:border-[var(--line-strong)]"
            placeholder="Search install, rip/haul, furniture, prep..."
          />
          <button
            type="button"
            onClick={() => {
              setSelectedKeys(new Set());
              setQuantities({});
              setCustomNotes({});
              setCustomNoteOpenKeys(new Set());
            }}
            disabled={busy || selectedItems.length === 0}
            className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
          >
            Clear
          </button>
        </div>

        {visibleItemsByGroup.length === 0 ? (
          <div className="border border-dashed border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-5 text-sm font-medium text-[var(--ink-muted)]">
            No line items match that search.
          </div>
        ) : (
          <div className="space-y-5">
            {visibleItemsByGroup.map((section) => (
              <section key={section.group} className="border border-[var(--line-soft)] bg-white">
                <div className="border-b border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                      {section.group}
                    </div>
                    <div className="mt-1 text-sm text-[var(--ink-muted)]">
                      {section.items.length} line{section.items.length === 1 ? "" : "s"}
                    </div>
                  </div>
                </div>
                <div className="divide-y divide-[var(--line-soft)]">
                  <div className="hidden grid-cols-[4.5rem_minmax(0,1fr)_8.5rem_4.5rem] gap-3 bg-white px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] sm:grid">
                    <span>Select</span>
                    <span>Line item</span>
                    <span>Qty</span>
                    <span>Unit</span>
                  </div>
                  {section.items.map((item) => {
                    const selected = selectedKeys.has(item.materialKey);
                    const quantity = quantities[item.materialKey] ?? "";
                    const isCustom = isCustomWorkItem(item);
                    const customNoteOpen = customNoteOpenKeys.has(item.materialKey) || Boolean(customNotes[item.materialKey]);

                    return (
                      <div
                        key={item.materialKey}
                        onClick={() => toggleItem(item.materialKey)}
                        className={`grid cursor-pointer gap-3 px-4 py-3 transition sm:grid-cols-[4.5rem_minmax(0,1fr)_8.5rem_4.5rem] sm:items-center ${
                          selected ? "bg-blue-50/70" : "hover:bg-[var(--panel-alt)]"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={selected}
                            onClick={(event) => event.stopPropagation()}
                            onChange={() => toggleItem(item.materialKey)}
                            disabled={busy}
                            className="mt-1 h-4 w-4 sm:mt-0"
                          />
                          {selected ? (
                            <span className="hidden border border-blue-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-blue-700 sm:inline-flex">
                              Selected
                            </span>
                          ) : null}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-[var(--ink-strong)]">
                            {item.materialLabel}
                          </span>
                          <span className="mt-1 block text-xs text-[var(--ink-muted)]">
                            {item.notes}
                          </span>
                        </span>
                        <span className="flex items-center gap-2">
                          <input
                            value={quantity}
                            onChange={(event) =>
                              setQuantities((current) => ({
                                ...current,
                                [item.materialKey]: event.target.value,
                              }))
                            }
                            onClick={(event) => event.stopPropagation()}
                            onFocus={() => {
                              setSelectedKeys((current) => {
                                if (current.has(item.materialKey)) return current;
                                const next = new Set(current);
                                next.add(item.materialKey);
                                return next;
                              });
                            }}
                            disabled={busy}
                            inputMode="decimal"
                            placeholder="Qty"
                            className="w-full border border-[var(--line-soft)] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[var(--line-strong)] disabled:opacity-50"
                          />
                        </span>
                        <span className="w-fit border border-[var(--line-soft)] bg-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                          {item.unit === "SYD" ? "SY" : item.unit}
                        </span>
                        {selected && isCustom ? (
                          <span className="sm:col-span-3 sm:col-start-2">
                            {customNoteOpen ? (
                              <textarea
                                value={customNotes[item.materialKey] ?? ""}
                                onChange={(event) =>
                                  setCustomNotes((current) => ({
                                    ...current,
                                    [item.materialKey]: event.target.value,
                                  }))
                                }
                                onClick={(event) => event.stopPropagation()}
                                rows={2}
                                disabled={busy}
                                autoFocus
                                placeholder="Describe the custom work for quote, job, work order, and installer pay."
                                className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] disabled:opacity-50"
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setCustomNoteOpenKeys((current) => {
                                    const next = new Set(current);
                                    next.add(item.materialKey);
                                    return next;
                                  });
                                }}
                                disabled={busy}
                                className="border border-[var(--line-soft)] bg-white px-3 py-2 text-left text-xs font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)] disabled:opacity-50"
                              >
                                Add custom work note
                              </button>
                            )}
                          </span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </OperationalDrilldownModal>
  );
}
