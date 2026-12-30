"use client";
import { useEffect, useMemo, useState } from "react";
import { Search, Sparkles } from "lucide-react";
import { EventCard } from "@/components/domain/EventCard";
import { RecommendationCard } from "@/components/domain/RecommendationCard";
import { EmptyState, ErrorState, PageHeader, SkeletonGrid, Tabs } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";
import { CATEGORIES } from "@/lib/taxonomy";
import type { EventStat, Recommendation } from "@/lib/types";

type List = { items: EventStat[]; clubs: { id: number; name: string }[]; registeredIds: number[] };

export default function Discover() {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [club, setClub] = useState("");
  const [category, setCategory] = useState("");
  const [interest, setInterest] = useState("");
  const [from, setFrom] = useState("");
  const [status, setStatus] = useState<"upcoming" | "past" | "all">("upcoming");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 300);
    return () => clearTimeout(t);
  }, [q]);
  const params = useMemo(() => {
    const p = new URLSearchParams({ status });
    if (debounced) p.set("q", debounced);
    if (club) p.set("club", club);
    if (category) p.set("category", category);
    if (interest) p.set("interest", interest);
    if (from) p.set("from", from);
    return p.toString();
  }, [debounced, club, category, interest, from, status]);
  const list = useApi<List>(`/api/events?${params}`);
  const recs = useApi<{ items: Recommendation[]; summary: string | null }>("/api/student/recommendations?limit=6");
  const registered = new Set(list.data?.registeredIds ?? []);
  return (
    <>
      <PageHeader eyebrow="Discover" title="Browse campus events" subtitle="Search, filter and register — AI picks are tailored to your interests." />
      <section className="mb-8">
        <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold"><Sparkles className="size-5 text-brand-700" />Recommended for you</h2>
        <p className="mb-3 text-sm text-slate-500">{recs.data?.summary ?? "Scored on your interests, past attendance, popularity, department trends and deadlines."}</p>
        {recs.error ? <ErrorState message={recs.error.message} onRetry={() => recs.reload()} /> : recs.loading || !recs.data ? <SkeletonGrid count={3} /> : recs.data.items.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{recs.data.items.map((r) => <RecommendationCard key={r.id} rec={r} onRegistered={() => list.reload(true)} />)}</div>
        ) : <EmptyState title="You're registered for every match!" hint="Check back as clubs publish new events." />}
      </section>

      <div className="card mb-4 grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search title, venue, description…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search events" />
        </div>
        <select className="input" value={club} onChange={(e) => setClub(e.target.value)} aria-label="Club"><option value="">All clubs</option>{list.data?.clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category"><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <select className="input" value={interest} onChange={(e) => setInterest(e.target.value)} aria-label="Interest or type"><option value="">Any interest / type</option>{["Workshop", "Seminar", "Talk", "Competition", "Hackathon", "Fest", "Social"].map((c) => <option key={c}>{c}</option>)}</select>
        <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
      </div>
      <Tabs value={status} onChange={setStatus} tabs={[{ id: "upcoming", label: "Upcoming & live" }, { id: "past", label: "Past" }, { id: "all", label: "All" }]} />
      {list.error ? <ErrorState message={list.error.message} onRetry={() => list.reload()} /> : list.loading && !list.data ? <SkeletonGrid /> : list.data && list.data.items.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{list.data.items.map((e) => <EventCard key={e.id} event={e} registered={registered.has(e.id)} />)}</div>
      ) : <EmptyState title="No events match these filters" hint="Try clearing a filter or searching another keyword." />}
    </>
  );
}
