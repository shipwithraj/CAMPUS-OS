"use client";
import Link from "next/link";
import { useState } from "react";
import { Pencil, Plus, QrCode } from "lucide-react";
import { Button, Chip, ErrorState, PageHeader, ProgressBar, SkeletonRows, StatusChip, Tabs } from "@/components/ui/kit";
import { DataTable } from "@/components/ui/DataTable";
import { useApi } from "@/hooks/useApi";
import { fmtDate } from "@/lib/client";
import type { EventStat } from "@/lib/types";

export default function EventManager() {
  const { data, error, loading, reload } = useApi<{ stats: EventStat[] }>("/api/club/dashboard");
  const [tab, setTab] = useState<"upcoming" | "past" | "all">("upcoming");
  const rows = (data?.stats ?? []).filter((s) => tab === "all" || (tab === "past" ? s.isPast : !s.isPast));
  return (
    <>
      <PageHeader eyebrow="Event manager" title="Your events" actions={<Button href="/club/events/new" icon={<Plus className="size-4" />}>Create event</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "upcoming", label: "Upcoming" }, { id: "past", label: "Past" }, { id: "all", label: "All" }]} />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? <SkeletonRows /> : (
        <DataTable rows={rows} rowKey={(r) => r.id} searchPlaceholder="Search events…" emptyTitle="No events here" emptyHint="Create your first event to start collecting registrations."
          columns={[
            { key: "title", header: "Event", searchValue: (r) => `${r.title} ${r.category}`, render: (r) => <div><Link href={`/club/events/${r.id}`} className="font-medium hover:text-brand-800">{r.title}</Link><p className="text-xs text-slate-500">{r.category} · {r.type}</p></div> },
            { key: "date", header: "Date", render: (r) => <span className="tabular text-slate-600">{fmtDate(r.startAt)}</span> },
            { key: "fill", header: "Registrations", render: (r) => <div className="w-40"><ProgressBar value={r.registered} max={r.capacity} /><p className="tabular mt-1 text-xs text-slate-500">{r.registered}/{r.capacity}{r.isPast && ` · ${r.attended} attended`}</p></div> },
            { key: "health", header: "Health", searchValue: (r) => r.health, render: (r) => <StatusChip health={r.health} /> },
            { key: "status", header: "Status", render: (r) => <Chip tone={r.status === "published" ? "green" : "slate"} className="capitalize">{r.status}</Chip> },
            { key: "actions", header: "", className: "text-right", render: (r) => <div className="flex justify-end gap-1"><Button size="sm" variant="secondary" href={`/club/events/${r.id}`} icon={<QrCode className="size-3.5" />}>Manage</Button><Button size="sm" variant="ghost" href={`/club/events/${r.id}/edit`} aria-label="Edit"><Pencil className="size-3.5" /></Button></div> },
          ]} />
      )}
    </>
  );
}
