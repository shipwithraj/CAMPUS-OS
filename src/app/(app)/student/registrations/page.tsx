"use client";
import Link from "next/link";
import { useState } from "react";
import { Award, Ticket } from "lucide-react";
import { QRCard } from "@/components/domain/QRCard";
import { Button, Chip, EmptyState, ErrorState, Modal, PageHeader, SkeletonRows, Tabs } from "@/components/ui/kit";
import { REG_STATUS, type MyReg } from "@/components/domain/regStatus";
import { DataTable } from "@/components/ui/DataTable";
import { useApi } from "@/hooks/useApi";
import { fmtDate, fmtTime } from "@/lib/client";

export default function MyRegistrations() {
  const { data, error, loading, reload } = useApi<MyReg[]>("/api/student/registrations");
  const [tab, setTab] = useState<"all" | "upcoming" | "past">("all");
  const [pass, setPass] = useState<MyReg | null>(null);
  const rows = (data ?? []).filter((r) => tab === "all" || (tab === "upcoming" ? new Date(r.event.endAt).getTime() >= Date.now() : new Date(r.event.endAt).getTime() < Date.now()));
  return (
    <>
      <PageHeader eyebrow="My registrations" title="Your events & passes" subtitle="Track status from registration to certificate." actions={<Button href="/student/discover" variant="outline">Find more events</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "all", label: `All (${data?.length ?? 0})` }, { id: "upcoming", label: "Upcoming" }, { id: "past", label: "Past" }]} />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? <SkeletonRows /> : data.length === 0 ? (
        <EmptyState title="No registrations yet" hint="Register for an event to get your QR pass." action={<Button href="/student/discover" size="sm">Discover events</Button>} />
      ) : (
        <DataTable rows={rows} rowKey={(r) => r.id} searchPlaceholder="Search events…" emptyTitle="No events in this view"
          columns={[
            { key: "event", header: "Event", searchValue: (r) => `${r.event.title} ${r.event.clubName}`, render: (r) => <div><Link href={`/events/${r.event.id}`} className="font-medium hover:text-brand-800">{r.event.title}</Link><p className="text-xs text-slate-500">{r.event.clubName} · {r.event.venue}</p></div> },
            { key: "date", header: "Date", render: (r) => <span className="tabular text-slate-600">{fmtDate(r.event.startAt)}, {fmtTime(r.event.startAt)}</span> },
            { key: "status", header: "Status", searchValue: (r) => REG_STATUS[r.status].label, render: (r) => <Chip tone={REG_STATUS[r.status].tone}>{REG_STATUS[r.status].label}</Chip> },
            { key: "action", header: "", className: "text-right", render: (r) => r.passToken ? <Button size="sm" variant="secondary" icon={<Ticket className="size-3.5" />} onClick={() => setPass(r)}>QR pass</Button> : r.certificateId ? <Button size="sm" variant="outline" icon={<Award className="size-3.5" />} href={`/verify/certificate/${r.certificateId}`}>Certificate</Button> : <span className="text-xs text-slate-400">—</span> },
          ]} />
      )}
      <Modal open={!!pass} onClose={() => setPass(null)} title="Your entry pass">
        {pass?.passToken && <QRCard token={pass.passToken} code={pass.code} title={pass.event.title} startAt={pass.event.startAt} venue={pass.event.venue} />}
      </Modal>
    </>
  );
}
