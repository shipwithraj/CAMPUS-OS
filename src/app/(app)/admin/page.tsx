"use client";
import { Award, CalendarCheck, CalendarDays, Building2, GraduationCap, Percent, Ticket, Activity } from "lucide-react";
import { useLiveEvent } from "@/components/providers";
import { Donut, HBar, StackedArea, TrendLine } from "@/components/domain/Charts";
import { ChartCard, ErrorState, PageHeader, Skeleton, StatCard, StatusChip } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";

type Row = Record<string, string | number>;
type Analytics = {
  totals: { totalEvents: number; activeEvents: number; totalStudents: number; totalClubs: number; totalRegistrations: number; totalAttendance: number; attendanceRate: number; certificatesIssued: number };
  charts: { registrationTrend: Row[]; attendanceTrend: Row[]; monthlyParticipation: Row[]; byCategory: Row[]; topEvents: Row[]; topClubs: Row[] };
  distribution: Record<string, number>;
};

export default function AdminOverview() {
  const { data, error, loading, reload } = useApi<Analytics>("/api/admin/analytics");
  useLiveEvent(["registration:new", "attendance:new", "stats:refresh"], () => void reload(true));
  const t = data?.totals;
  return (
    <>
      <PageHeader eyebrow="Super admin" title="Campus overview" subtitle="Live platform analytics — refreshes automatically on every registration and check-in." />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data || !t ? (
        <div className="space-y-6"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}</div><div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-72 rounded-2xl" /><Skeleton className="h-72 rounded-2xl" /></div></div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total events" value={t.totalEvents} icon={<CalendarDays className="size-5" />} />
            <StatCard label="Active events" value={t.activeEvents} icon={<Activity className="size-5" />} hint="upcoming & ongoing" />
            <StatCard label="Total students" value={t.totalStudents} icon={<GraduationCap className="size-5" />} />
            <StatCard label="Total clubs" value={t.totalClubs} icon={<Building2 className="size-5" />} />
            <StatCard label="Registrations" value={t.totalRegistrations} icon={<Ticket className="size-5" />} />
            <StatCard label="Attendance" value={t.totalAttendance} icon={<CalendarCheck className="size-5" />} />
            <StatCard label="Attendance rate" value={t.attendanceRate} suffix="%" icon={<Percent className="size-5" />} hint="past events" />
            <StatCard label="Certificates issued" value={t.certificatesIssued} icon={<Award className="size-5" />} />
          </div>
          <div className="card flex flex-wrap items-center gap-3 p-4"><span className="text-sm font-semibold text-slate-700">Event health:</span>{Object.entries(data.distribution).map(([h, n]) => <span key={h} className="flex items-center gap-1.5"><StatusChip health={h} /><span className="tabular text-sm font-semibold">{n}</span></span>)}</div>
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Registration trend" subtitle="Weekly, last 12 weeks"><TrendLine data={data.charts.registrationTrend} name="Registrations" /></ChartCard>
            <ChartCard title="Attendance trend" subtitle="Weekly check-ins, last 12 weeks"><TrendLine data={data.charts.attendanceTrend} color="#6366f1" name="Check-ins" /></ChartCard>
            <ChartCard title="Events by category"><Donut data={data.charts.byCategory} /></ChartCard>
            <ChartCard title="Monthly participation" subtitle="Registrations vs attendance"><StackedArea data={data.charts.monthlyParticipation} /></ChartCard>
            <ChartCard title="Top performing events" subtitle="By registrations"><HBar data={data.charts.topEvents} /></ChartCard>
            <ChartCard title="Top clubs" subtitle="By total registrations"><HBar data={data.charts.topClubs} color="#0891b2" /></ChartCard>
          </div>
        </div>
      )}
    </>
  );
}
