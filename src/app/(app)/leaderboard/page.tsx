"use client";
import { Medal, Trophy } from "lucide-react";
import { useAuth } from "@/components/providers";
import { Card, cx, EmptyState, ErrorState, PageHeader, SkeletonRows } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";

type Row = { id: number; name: string; department: string | null; semester: number | null; points: number; attended: number; rank: number };

const MEDAL = ["bg-amber-400 text-white", "bg-slate-400 text-white", "bg-orange-400 text-white"];

export default function Leaderboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<{ items: Row[]; me: { rank: number; points: number } | null }>("/api/leaderboard");
  const top3 = data?.items.slice(0, 3) ?? [];
  return (
    <>
      <PageHeader eyebrow="Gamification" title="Campus leaderboard" subtitle="Register +10 · Attend +50 · Workshop completion +75 · Volunteer +100" />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? <SkeletonRows rows={8} /> : data.items.length === 0 ? <EmptyState title="No points yet" /> : (
        <div className="space-y-6">
          {data.me && <Card className="flex items-center gap-4 bg-gradient-to-r from-brand-800 to-brand-600 p-5 text-white"><Trophy className="size-10" /><div><p className="text-sm opacity-80">Your rank</p><p className="tabular text-3xl font-semibold">#{data.me.rank}</p></div><div className="ml-auto text-right"><p className="text-sm opacity-80">Points</p><p className="tabular text-3xl font-semibold">{data.me.points}</p></div></Card>}
          <div className="grid gap-4 sm:grid-cols-3">
            {top3.map((r, i) => (
              <Card key={r.id} hover className={cx("flex flex-col items-center p-5 text-center", i === 0 && "ring-2 ring-amber-300")}>
                <div className={cx("mb-2 grid size-12 place-items-center rounded-full text-lg font-bold", MEDAL[i])}><Medal className="size-6" /></div>
                <p className="font-semibold">{r.name}</p>
                <p className="text-xs text-slate-500">{r.department} · Sem {r.semester}</p>
                <p className="tabular mt-2 text-2xl font-semibold text-brand-800">{r.points} pts</p>
                <p className="text-xs text-slate-500">{r.attended} events attended</p>
              </Card>
            ))}
          </div>
          <Card className="overflow-hidden">
            <ul className="divide-y divide-slate-100">
              {data.items.map((r) => (
                <li key={r.id} className={cx("flex items-center gap-3 px-4 py-3", r.id === user?.id && "bg-brand-50")}>
                  <span className={cx("tabular grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold", r.rank <= 3 ? MEDAL[r.rank - 1] : "bg-slate-100 text-slate-600")}>{r.rank}</span>
                  <div className="min-w-0 flex-1"><p className="truncate font-medium">{r.name}{r.id === user?.id && <span className="ml-2 text-xs font-semibold text-brand-700">(You)</span>}</p><p className="text-xs text-slate-500">{r.department} · Sem {r.semester} · {r.attended} attended</p></div>
                  <span className="tabular font-semibold text-slate-900">{r.points}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
