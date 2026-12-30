"use client";
import Link from "next/link";
import { CalendarCheck, CalendarX, Percent } from "lucide-react";
import { Chip, EmptyState, ErrorState, PageHeader, SkeletonRows, StatCard } from "@/components/ui/kit";
import { DataTable } from "@/components/ui/DataTable";
import { REG_STATUS, type MyReg } from "@/components/domain/regStatus";
import { useApi } from "@/hooks/useApi";
import { fmtDate, fmtTime } from "@/lib/client";

export default function AttendanceHistory() {
  const { data, error, loading, reload } = useApi<MyReg[]>("/api/student/registrations");
  const past = (data ?? []).filter((r) => r.status !== "registered");
  const attended = past.filter((r) => r.status !== "missed").length;
  const rate = past.length ? Math.round((attended / past.length) * 100) : 0;
  return (
    <>
      <PageHeader eyebrow="Attendance" title="Attendance history" subtitle="Every check-in verified by QR scan at the venue." />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? <SkeletonRows /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Attended" value={attended} icon={<CalendarCheck className="size-5" />} />
            <StatCard label="Missed" value={past.length - attended} icon={<CalendarX className="size-5" />} />
            <StatCard label="Attendance rate" value={rate} suffix="%" icon={<Percent className="size-5" />} />
          </div>
          {past.length === 0 ? <EmptyState title="No attendance records yet" hint="Attend an event and get your QR pass scanned at the venue." /> : (
            <DataTable rows={past} rowKey={(r) => r.id} searchPlaceholder="Search history…"
              columns={[
                { key: "event", header: "Event", searchValue: (r) => r.event.title, render: (r) => <div><Link href={`/events/${r.event.id}`} className="font-medium hover:text-brand-800">{r.event.title}</Link><p className="text-xs text-slate-500">{r.event.clubName}</p></div> },
                { key: "date", header: "Event date", render: (r) => <span className="tabular text-slate-600">{fmtDate(r.event.startAt)}</span> },
                { key: "checkin", header: "Checked in", render: (r) => <span className="tabular text-slate-600">{r.attendedAt ? fmtTime(r.attendedAt) : "—"}</span> },
                { key: "status", header: "Status", render: (r) => <Chip tone={REG_STATUS[r.status].tone}>{REG_STATUS[r.status].label}</Chip> },
              ]} />
          )}
        </div>
      )}
    </>
  );
}
