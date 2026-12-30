"use client";
import { AskAI, InsightList } from "@/components/domain/Insights";
import { ErrorState, PageHeader, SkeletonGrid, StatusChip } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";
import type { EventStat, Insight } from "@/lib/types";

export default function ClubInsights() {
  const { data, error, loading, reload } = useApi<{ stats: EventStat[]; insights: Insight[]; distribution: Record<string, number> }>("/api/club/dashboard");
  return (
    <>
      <PageHeader eyebrow="AI Event Intelligence" title="Insights for your club" subtitle="Every number below is computed live from your registrations and attendance." />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? <SkeletonGrid count={4} className="h-32" /> : (
        <div className="grid gap-6 xl:grid-cols-5">
          <div className="space-y-4 xl:col-span-3">
            <div className="flex flex-wrap gap-2">{Object.entries(data.distribution).map(([h, n]) => <span key={h} className="flex items-center gap-1.5"><StatusChip health={h} /><span className="tabular text-sm font-semibold">{n}</span></span>)}</div>
            <InsightList insights={data.insights} eventHref={(id) => `/club/events/${id}`} />
          </div>
          <div className="xl:col-span-2"><AskAI /></div>
        </div>
      )}
    </>
  );
}
