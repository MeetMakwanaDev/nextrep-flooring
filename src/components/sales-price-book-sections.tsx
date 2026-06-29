import type { FormEvent } from "react";
import { Field } from "@/components/sales-page-ui";
import {
  type SalespersonProfile,
} from "@/lib/sales-workspace";

const priceBookControlClassName =
  "w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)]";

export function SalesCommissionRulesSection({
  canManage,
  commissionNotes,
  commissionPerson,
  commissionPersonId,
  commissionRateValue,
  onCommissionNotesChange,
  onCommissionPersonChange,
  onCommissionRateChange,
  onSaveCommissionRate,
  salespeople,
  savingCommission,
}: {
  canManage: boolean;
  commissionNotes: string;
  commissionPerson: SalespersonProfile | null;
  commissionPersonId: string;
  commissionRateValue: string;
  onCommissionNotesChange: (value: string) => void;
  onCommissionPersonChange: (value: string) => void;
  onCommissionRateChange: (value: string) => void;
  onSaveCommissionRate: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  salespeople: SalespersonProfile[];
  savingCommission: boolean;
}) {
  return (
    <section className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4">
      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Salesperson Commissions
          </div>
          <h4 className="mt-2 text-lg font-semibold text-[var(--ink-strong)]">
            Default commission by person
          </h4>
        </div>
        <div className="text-sm text-[var(--ink-muted)]">
          Used automatically on future quote lines.
        </div>
      </div>

      {canManage ? (
        <form
          onSubmit={onSaveCommissionRate}
          className="mt-4 grid gap-3 md:grid-cols-[1.2fr_0.6fr_1fr_auto] md:items-end"
        >
          <Field label="Salesperson">
            <select
              value={commissionPersonId}
              onChange={(event) => onCommissionPersonChange(event.target.value)}
              className={priceBookControlClassName}
            >
              {salespeople.map((person) => (
                <option key={person.userId} value={person.userId}>
                  {person.displayName} ({person.email})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Commission %">
            <input
              value={commissionRateValue}
              onChange={(event) => onCommissionRateChange(event.target.value)}
              className={priceBookControlClassName}
            />
          </Field>
          <Field label="Notes">
            <input
              value={commissionNotes}
              onChange={(event) => onCommissionNotesChange(event.target.value)}
              className={priceBookControlClassName}
            />
          </Field>
          <button
            type="submit"
            disabled={savingCommission || !commissionPerson}
            className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {savingCommission ? "Saving..." : "Save"}
          </button>
        </form>
      ) : null}

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {salespeople.length === 0 ? (
          <div className="border border-dashed border-[var(--line-strong)] bg-white px-4 py-3 text-sm text-[var(--ink-muted)]">
            No registered sales users found.
          </div>
        ) : (
          salespeople.map((person) => (
            <div key={person.userId} className="border border-[var(--line-soft)] bg-white p-3">
              <div className="font-semibold text-[var(--ink-strong)]">{person.displayName}</div>
              <div className="mt-1 truncate text-xs text-[var(--ink-muted)]">{person.email}</div>
              <div className="mt-3 text-sm font-semibold text-[var(--ink-soft)]">
                {person.defaultCommissionRate === null || person.defaultCommissionRate === undefined
                  ? "No commission set"
                  : `${person.defaultCommissionRate}%`}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
