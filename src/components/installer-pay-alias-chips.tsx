import {
  getInstallerPayMaterialKeyAliasItems,
  getInstallerPayMaterialKeyAliases,
} from "@/lib/installer-pay";

type InstallerPayAliasChipsProps = {
  materialKey: string | null | undefined;
  limit?: number;
};

export default function InstallerPayAliasChips({
  materialKey,
  limit = 6,
}: InstallerPayAliasChipsProps) {
  const aliases = getInstallerPayMaterialKeyAliasItems(materialKey, limit);
  const remaining = Math.max(0, getInstallerPayMaterialKeyAliases(materialKey).length - aliases.length);

  if (aliases.length === 0) return null;

  return (
    <div className="mt-2 flex max-w-[280px] flex-wrap gap-1.5">
      <div className="w-full text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
        Matches
      </div>
      {aliases.map((alias) => (
        <span
          key={alias}
          className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-soft)]"
        >
          {alias}
        </span>
      ))}
      {remaining > 0 ? (
        <span className="border border-[var(--line-soft)] bg-white px-2 py-1 text-[11px] font-semibold text-[var(--ink-muted)]">
          +{remaining}
        </span>
      ) : null}
    </div>
  );
}
