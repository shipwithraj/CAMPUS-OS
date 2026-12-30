"use client";
import { useMemo, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { EmptyState } from "./kit";

export type Column<T> = { key: string; header: string; render: (row: T) => ReactNode; className?: string; searchValue?: (row: T) => string };

/** Table with sticky header + search; collapses to stacked cards below 768px. */
export function DataTable<T>({ rows, columns, rowKey, searchPlaceholder = "Search…", toolbar, emptyTitle = "Nothing here yet", emptyHint }: {
  rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string | number; searchPlaceholder?: string; toolbar?: ReactNode; emptyTitle?: string; emptyHint?: string;
}) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((r) => columns.some((c) => (c.searchValue?.(r) ?? "").toLowerCase().includes(term)));
  }, [rows, columns, q]);
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} className="input pl-9" aria-label="Search table" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="tabular text-xs text-slate-500">{filtered.length} of {rows.length}</span>
          {toolbar}
        </div>
      </div>
      {filtered.length === 0 ? (
        <EmptyState title={emptyTitle} hint={q ? "Try a different search term." : emptyHint} />
      ) : (
        <>
          <div className="card hidden max-h-[640px] overflow-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur">
                <tr>{columns.map((c) => <th key={c.key} className={`border-b border-slate-200 px-4 py-3 text-xs font-semibold tracking-wide text-slate-500 uppercase ${c.className ?? ""}`}>{c.header}</th>)}</tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={rowKey(r)} className="border-b border-slate-100 transition last:border-0 hover:bg-brand-50/40">
                    {columns.map((c) => <td key={c.key} className={`px-4 py-3 align-middle ${c.className ?? ""}`}>{c.render(r)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-2 md:hidden">
            {filtered.map((r) => (
              <div key={rowKey(r)} className="card space-y-1.5 p-4">
                {columns.map((c) => (
                  <div key={c.key} className="flex items-start justify-between gap-3 text-sm">
                    <span className="shrink-0 text-xs font-medium text-slate-500">{c.header}</span>
                    <span className="min-w-0 text-right">{c.render(r)}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
