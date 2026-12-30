"use client";
import Link from "next/link";
import { CalendarDays, CalendarClock, Percent, Plus, Star, Users } from "lucide-react";
import { useAuth, useLiveEvent } from "@/components/providers";
import { InsightList } from "@/components/domain/Insights";
import { Button, Card, ErrorState, PageHeader, ProgressBar, Skeleton, StatCard, StatusChip } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";
import { fmtShort } from "@/lib/client";
import type { EventStat, Insight } from "@/lib/types";

type ClubDash = { club: { name: string; coordinator: string }; kpis: { totalEvents: number; upcomingEvents: number; totalRegistrations: number; avgAttendance: number; pointsEarned: number; totalAttended: number }; stats: EventStat[]; insights: Insight[]; distribution: Record<string, number> };

export default function ClubDashboard() {
  const { club } = useAuth();
  const { data, error, loading, reload } = useApi<ClubDash>("/api/club/dashboard");
  useLiveEvent(["registration:new", "attendance:new"], (m) => club && Number(m.data.clubId) === club.id && void reload(true));
  const upcoming = data?.stats.filter((s) => !s.isPast).slice(0, 6) ?? [];
  return (
    <>
      <PageHeader eyebrow={club?.name ?? "Organizer"} title="Club dashboard" subtitle={data ? `Coordinator: ${data.club.coordinator}` : undefined} actions={<Button href="/club/events/new" icon={<Plus className="size-4" />}>Create event</Button>} />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}</div> : (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="Total events" value={data.kpis.totalEvents} icon={<CalendarDays className="size-5" />} />
            <StatCard label="Upcoming" value={data.kpis.upcomingEvents} icon={<CalendarClock className="size-5" />} />
            <StatCard label="Registrations" value={data.kpis.totalRegistrations} icon={<Users className="size-5" />} hint={`${data.kpis.totalAttended} attended`} />
            <StatCard label="Avg attendance" value={data.kpis.avgAttendance} suffix="%" icon={<Percent className="size-5" />} delta={data.kpis.avgAttendance >= 70 ? "Strong" : "Needs work"} deltaTone={data.kpis.avgAttendance >= 70 ? "green" : "amber"} />
            <StatCard label="Points earned by members" value={data.kpis.pointsEarned} icon={<Star className="size-5" />} />
          </div>
          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="p-5 lg:col-span-3">
              <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Capacity monitor · upcoming</h2><Link href="/club/events" className="text-sm font-semibold text-brand-700 hover:underline">All events</Link></div>
              <ul className="space-y-4">
                {upcoming.map((e) => (
                  <li key={e.id}>
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><Link href={`/club/events/${e.id}`} className="font-medium hover:text-brand-800">{e.title}</Link><StatusChip health={e.health} /></div>
                    <div className="flex items-center gap-3"><ProgressBar value={e.registered} max={e.capacity} className="flex-1" showLabel /><span className="tabular w-20 text-right text-xs text-slate-500">{e.registered}/{e.capacity}</span></div>
                    <p className="text-xs text-slate-500">{fmtShort(e.startAt)} · {e.venue}</p>
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="p-5 lg:col-span-2">
              <h2 className="mb-3 font-semibold">Event health</h2>
              <div className="grid grid-cols-2 gap-2">
                {["high_demand", "healthy", "low", "at_risk", "completed", "low_attendance"].map((h) => (
                  <div key={h} className="rounded-xl border border-slate-100 bg-slate-50 p-3"><StatusChip health={h} /><p className="tabular mt-2 text-2xl font-semibold">{data.distribution[h] ?? 0}</p></div>
                ))}
              </div>
            </Card>
          </div>
          <section>
            <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">AI Event Intelligence</h2><Link href="/club/insights" className="text-sm font-semibold text-brand-700 hover:underline">Open & ask the AI</Link></div>
            <InsightList insights={data.insights.slice(0, 4)} eventHref={(id) => `/club/events/${id}`} />
          </section>
        </div>
      )}
    </>
  );
}
