import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Column = { key: string; label: string; end?: boolean };

/** جدول على الشاشة الواسعة، وبطاقة لكل صف على الضيقة. أول خلية عنوان الصف. */
export function DataTable({ label, columns, rows }: { label: string; columns: Column[]; rows: { id: string; cells: ReactNode[] }[] }) {
  const wide = "@min-[52rem]:table-cell @min-[52rem]:py-3 @min-[52rem]:pe-4 @min-[52rem]:align-top @min-[52rem]:last:pe-0";
  return (
    <table role="table" aria-label={label} className="block w-full text-start @min-[52rem]:table @min-[52rem]:text-sm">
      <thead role="rowgroup" className="sr-only @min-[52rem]:not-sr-only @min-[52rem]:table-header-group">
        <tr role="row">
          {columns.map((c) => <th key={c.key} role="columnheader" scope="col" className={cn("pe-4 pb-2 align-bottom font-normal text-muted last:pe-0", c.end ? "text-end" : "text-start")}>{c.label}</th>)}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block @min-[52rem]:table-row-group">
        {rows.map((row) => (
          <tr key={row.id} role="row" className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line/50 py-4 @min-[52rem]:table-row">
            {row.cells.map((cell, i) => i === 0 ? (
              <th key={i} role="rowheader" scope="row" className={cn("col-span-2 min-w-0 text-start font-normal", wide)}>{cell}</th>
            ) : (
              <td key={i} role="cell" className={cn("min-w-0 break-words", columns[i]?.end && "@min-[52rem]:text-end", wide)}>
                <span className="block text-sm text-muted @min-[52rem]:sr-only">{columns[i]?.label}</span>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
