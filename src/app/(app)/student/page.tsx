"use client";
import Link from "next/link";
import { Award, CalendarCheck, Percent, Sparkles, Star, Ticket, Trophy } from "lucide-react";
import { useAuth } from "@/components/providers";
import { RecommendationCard } from "@/components/domain/RecommendationCard";
import { Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, SkeletonGrid, StatCard } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";
import { fmtShort, fmtTime } from "@/lib/client";
import type { Recommendation } from "@/lib/types";

type Dash = {
  stats: { registered: number; attended: number; upcoming: number; attendanceRate: number; points: number; rank: number; certificates: number; unread: number };
  upcoming: { id: number; title: string; startAt: string; venue: string; category: string; code: string }[];
  recommendations: Recommendation[];
  aiSummary: string | null;
};

export default function StudentDashboard() {
  const { user, refresh } = useAuth();
  const { data, error, loading, reload } = useApi<Dash>("/api/student/dashboard");
  const first = user?.name.split(" ")[0];
  return (
    <>
      <PageHeader eyebrow="Student dashboard" title={`Welcome back, ${first} 👋`} subtitle="Your campus activity, AI picks and progress at a glance." actions={<Button href="/student/discover" icon={<Sparkles className="size-4" />}>Discover events</Button>} />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? (
        <div className="space-y-6"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}</div><SkeletonGrid count={3} /></div>
      ) : (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Events attended" value={data.stats.attended} icon={<CalendarCheck className="size-5" />} hint={`${data.stats.registered} registered in total`} />
            <StatCard label="Attendance rate" value={data.stats.attendanceRate} suffix="%" icon={<Percent className="size-5" />} delta={data.stats.attendanceRate >= 75 ? "Excellent" : "Keep going"} deltaTone={data.stats.attendanceRate >= 75 ? "green" : "amber"} />
            <StatCard label="Points earned" value={data.stats.points} icon={<Star className="size-5" />} hint="Register +10 · Attend +50 · Workshop +75" />
            <StatCard label="Campus rank" value={data.stats.rank} suffix="" icon={<Trophy className="size-5" />} delta={data.stats.rank <= 10 ? "Top 10 🏆" : `#${data.stats.rank}`} deltaTone="violet" />
          </div>

          <section>
            <div className="mb-3 flex items-end justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="size-5 text-brand-700" />Recommended for you</h2>
                <p className="text-sm text-slate-500">{data.aiSummary ?? `Matched to your interests: ${user?.interests.join(", ") || "add interests in your profile"}.`}</p>
              </div>
              <Link href="/student/discover" className="text-sm font-semibold text-brand-700 hover:underline">See all</Link>
            </div>
            {data.recommendations.length ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {data.recommendations.map((r) => <RecommendationCard key={r.id} rec={r} onRegistered={() => { void reload(true); void refresh(); }} />)}
              </div>
            ) : <EmptyState title="No recommendations yet" hint="Add interests to your profile to get personalised matches." action={<Button href="/profile" size="sm">Update interests</Button>} />}
          </section>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="p-5 lg:col-span-2">
              <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Your upcoming events</h2><Link href="/student/registrations" className="text-sm font-semibold text-brand-700 hover:underline">All registrations</Link></div>
              {data.upcoming.length ? (
                <ul className="divide-y divide-slate-100">
                  {data.upcoming.map((e) => (
                    <li key={e.id} className="flex items-center gap-3 py-3">
                      <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-xs font-semibold text-brand-800">{fmtShort(e.startAt)}</div>
                      <div className="min-w-0 flex-1"><Link href={`/events/${e.id}`} className="truncate font-medium hover:text-brand-800">{e.title}</Link><p className="text-xs text-slate-500">{fmtTime(e.startAt)} · {e.venue}</p></div>
                      <Button size="sm" variant="secondary" href={`/events/${e.id}`} icon={<Ticket className="size-3.5" />}>QR pass</Button>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState title="No upcoming registrations" hint="Pick an event from your recommendations above." />}
            </Card>
            <Card className="flex flex-col gap-3 p-5">
              <h2 className="font-semibold">Achievements</h2>
              <div className="flex items-center gap-3 rounded-xl bg-amber-50 p-3"><Award className="size-8 text-amber-600" /><div><p className="tabular text-2xl font-semibold">{data.stats.certificates}</p><p className="text-xs text-slate-600">Verified certificates</p></div></div>
              <div className="flex items-center gap-3 rounded-xl bg-brand-50 p-3"><Ticket className="size-8 text-brand-700" /><div><p className="tabular text-2xl font-semibold">{data.stats.upcoming}</p><p className="text-xs text-slate-600">Upcoming passes</p></div></div>
              <Button variant="outline" href="/leaderboard" icon={<Trophy className="size-4" />}>View leaderboard</Button>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
