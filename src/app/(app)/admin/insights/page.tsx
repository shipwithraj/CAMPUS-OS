"use client";
import { AskAI, InsightList } from "@/components/domain/Insights";
import { Card, ErrorState, PageHeader, ProgressBar, SkeletonGrid, StatusChip } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";
import type { EventStat, Insight } from "@/lib/types";

export default function AdminInsights() {
  const { data, error, loading, reload } = useApi<{ stats: EventStat[]; insights: Insight[]; distribution: Record<string, number> }>("/api/admin/insights");
  const live = data?.stats.filter((s) => !s.isPast && s.status === "published") ?? [];
  const groups = ["high_demand", "healthy", "low", "at_risk"] as const;
  return (
    <>
      <PageHeader eyebrow="AI Campus Insights" title="Event intelligence" subtitle="Health classification and recommendations computed live from the database." />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? <SkeletonGrid count={4} className="h-32" /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {groups.map((g) => (
              <Card key={g} className="p-4">
                <div className="mb-3 flex items-center justify-between"><StatusChip health={g} /><span className="tabular text-2xl font-semibold">{data.distribution[g] ?? 0}</span></div>
                <ul className="space-y-2">
                  {live.filter((s) => s.health === g).slice(0, 4).map((s) => <li key={s.id}><p className="truncate text-xs font-medium">{s.title}</p><ProgressBar value={s.registered} max={s.capacity} showLabel /></li>)}
                  {!live.some((s) => s.health === g) && <li className="text-xs text-slate-400">No events</li>}
                </ul>
              </Card>
            ))}
          </div>
          <div className="grid gap-6 xl:grid-cols-5">
            <div className="xl:col-span-3"><InsightList insights={data.insights} eventHref={(id) => `/events/${id}`} /></div>
            <div className="xl:col-span-2"><AskAI /></div>
          </div>
        </div>
      )}
    </>
  );
}
