type TableMessageRowProps = {
  colSpan: number;
  label: string;
  className?: string;
};

export default function TableMessageRow({
  colSpan,
  label,
  className = "px-3 py-10 text-center text-sm text-[var(--ink-muted)]",
}: TableMessageRowProps) {
  return (
    <tr>
      <td colSpan={colSpan} className={className}>
        {label}
      </td>
    </tr>
  );
}
