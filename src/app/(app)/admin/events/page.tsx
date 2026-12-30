"use client";
import Link from "next/link";
import { useState } from "react";
import { Star, XCircle, RotateCcw } from "lucide-react";
import { useToast } from "@/components/providers";
import { Button, Chip, ConfirmModal, ErrorState, PageHeader, ProgressBar, SkeletonRows, StatusChip } from "@/components/ui/kit";
import { DataTable } from "@/components/ui/DataTable";
import { useApi } from "@/hooks/useApi";
import { api, ApiError, fmtDate } from "@/lib/client";
import type { EventStat } from "@/lib/types";

export default function AdminEvents() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi<EventStat[]>("/api/admin/events");
  const [cancel, setCancel] = useState<EventStat | null>(null);
  const patch = async (e: EventStat, body: Record<string, unknown>, msg: string) => {
    try {
      await api("/api/admin/events", { method: "PATCH", body: { id: e.id, ...body } });
      toast("success", msg, e.title);
      await reload(true);
    } catch (err) {
      toast("error", "Update failed", err instanceof ApiError ? err.message : undefined);
    } finally {
      setCancel(null);
    }
  };
  return (
    <>
      <PageHeader eyebrow="Management" title="All events" subtitle="Feature, cancel or restore events across every club." />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? <SkeletonRows /> : (
        <DataTable rows={data} rowKey={(r) => r.id} searchPlaceholder="Search events, clubs…"
          columns={[
            { key: "title", header: "Event", searchValue: (r) => `${r.title} ${r.clubName} ${r.category}`, render: (r) => <div><Link href={`/events/${r.id}`} className="font-medium hover:text-brand-800">{r.featured && "⭐ "}{r.title}</Link><p className="text-xs text-slate-500">{r.clubName} · {r.category}</p></div> },
            { key: "date", header: "Date", render: (r) => <span className="tabular text-slate-600">{fmtDate(r.startAt)}</span> },
            { key: "fill", header: "Fill", render: (r) => <div className="w-36"><ProgressBar value={r.registered} max={r.capacity} /><p className="tabular mt-1 text-xs text-slate-500">{r.registered}/{r.capacity}</p></div> },
            { key: "health", header: "Health", searchValue: (r) => r.health, render: (r) => <StatusChip health={r.health} /> },
            { key: "status", header: "Status", render: (r) => <Chip tone={r.status === "published" ? "green" : "slate"} className="capitalize">{r.status}</Chip> },
            { key: "act", header: "", className: "text-right", render: (r) => <div className="flex justify-end gap-1">
              <Button size="sm" variant={r.featured ? "secondary" : "ghost"} icon={<Star className="size-3.5" />} onClick={() => void patch(r, { featured: !r.featured }, r.featured ? "Unfeatured" : "Featured")}>{r.featured ? "Featured" : "Feature"}</Button>
              {r.status === "cancelled" ? <Button size="sm" variant="outline" icon={<RotateCcw className="size-3.5" />} onClick={() => void patch(r, { status: "published" }, "Event restored")}>Restore</Button> : !r.isPast && <Button size="sm" variant="ghost" icon={<XCircle className="size-3.5" />} onClick={() => setCancel(r)}>Cancel</Button>}
            </div> },
          ]} />
      )}
      <ConfirmModal open={!!cancel} danger title="Cancel this event?" confirmLabel="Cancel event" onClose={() => setCancel(null)} onConfirm={() => cancel && void patch(cancel, { status: "cancelled" }, "Event cancelled")} message={<><b>{cancel?.title}</b> will be removed from discovery and closed for registration. {cancel?.registered} registered students keep their records.</>} />
    </>
  );
}
