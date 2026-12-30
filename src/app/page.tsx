"use client";
import Link from "next/link";
import { ArrowRight, Award, BarChart3, BrainCircuit, CalendarCog, QrCode, Trophy, UserPlus, Search, Ticket, BadgeCheck } from "lucide-react";
import { useAuth } from "@/components/providers";
import { Brand } from "@/components/shell/AppShell";
import { EventCard } from "@/components/domain/EventCard";
import { Button, ErrorState, Skeleton, SkeletonGrid, useCountUp } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";
import { HOME } from "@/lib/nav";
import type { EventStat } from "@/lib/types";

type Stats = { totals: { totalEvents: number; totalStudents: number; totalClubs: number; certificatesIssued: number; totalRegistrations: number }; featured: EventStat[] };

function Stat({ label, value }: { label: string; value: number }) {
  const v = useCountUp(value, 1000);
  return <div><p className="tabular text-3xl font-semibold text-white sm:text-4xl">{v.toLocaleString("en-IN")}</p><p className="text-sm text-brand-100">{label}</p></div>;
}

const STEPS = [
  { icon: UserPlus, title: "Create your profile", body: "Add your department and interests in under a minute." },
  { icon: Search, title: "Get AI matches", body: "Events ranked by interest, history, popularity and deadlines." },
  { icon: Ticket, title: "Register & get a QR pass", body: "One tap. Your signed pass is ready instantly." },
  { icon: BadgeCheck, title: "Attend & earn", body: "Scan in, collect points and a verifiable certificate." },
];
const FEATURES = [
  { icon: BrainCircuit, title: "AI Recommendations", body: "Explainable match scores with the reasons behind every pick." },
  { icon: CalendarCog, title: "Event Management", body: "Create events, monitor capacity live and export registrations." },
  { icon: QrCode, title: "QR Attendance", body: "Signed passes; duplicates and invalid scans blocked instantly." },
  { icon: Award, title: "Digital Certificates", body: "Auto-issued on attendance with public verification links." },
  { icon: BarChart3, title: "Real-Time Analytics", body: "Event health, campus trends and Ask-the-AI insights." },
  { icon: Trophy, title: "Gamification", body: "Points for every action and a campus-wide leaderboard." },
];

export default function Landing() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<Stats>("/api/public/stats");
  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 md:px-8">
          <Brand />
          <nav className="flex items-center gap-2">
            <a href="#features" className="hidden px-3 text-sm font-medium text-slate-600 hover:text-slate-900 sm:block">Features</a>
            <a href="#events" className="hidden px-3 text-sm font-medium text-slate-600 hover:text-slate-900 sm:block">Events</a>
            {user ? <Button href={HOME[user.role]} size="sm">Open dashboard</Button> : <><Button href="/login" variant="ghost" size="sm">Sign in</Button><Button href="/register" size="sm">Get started</Button></>}
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700">
        <div className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-0 size-72 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-16 md:px-8 md:py-24 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-brand-50 ring-1 ring-white/20">✨ AI-powered campus engagement</p>
            <h1 className="text-4xl leading-tight font-semibold text-white sm:text-5xl">CampusOS — Smart Campus Event & Engagement Platform</h1>
            <p className="mt-4 max-w-xl text-lg text-brand-50/90">Discover events made for you, register with a QR pass, earn verified certificates — while organizers get live capacity, attendance and AI insights.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button href={user ? HOME[user.role] : "/login"} size="lg" className="bg-white !text-brand-800 hover:bg-brand-50" icon={<ArrowRight className="size-5" />}>{user ? "Go to dashboard" : "Try the live demo"}</Button>
              <Button href="/register" size="lg" variant="outline" className="border-white/30 bg-white/5 !text-white hover:bg-white/10">Create student account</Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-6 rounded-3xl bg-white/5 p-8 ring-1 ring-white/15 backdrop-blur">
            {error ? <p className="col-span-2 text-sm text-brand-50">Live stats unavailable. <button className="underline" onClick={() => reload()}>Retry</button></p> : loading || !data ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-16 !bg-white/10" />) : (
              <>
                <Stat label="Campus events" value={data.totals.totalEvents} />
                <Stat label="Students engaged" value={data.totals.totalStudents} />
                <Stat label="Active clubs" value={data.totals.totalClubs} />
                <Stat label="Certificates issued" value={data.totals.certificatesIssued} />
              </>
            )}
          </div>
        </div>
      </section>

      <section id="events" className="mx-auto max-w-7xl px-4 py-16 md:px-8">
        <div className="mb-6 flex items-end justify-between gap-4"><div><p className="text-xs font-semibold tracking-wider text-brand-700 uppercase">Happening soon</p><h2 className="text-2xl font-semibold sm:text-3xl">Featured upcoming events</h2></div><Link href="/login" className="text-sm font-semibold text-brand-700 hover:underline">Browse all →</Link></div>
        {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? <SkeletonGrid /> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{data.featured.map((e) => <EventCard key={e.id} event={e} />)}</div>}
      </section>

      <section className="bg-canvas py-16">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <p className="text-xs font-semibold tracking-wider text-brand-700 uppercase">How it works</p>
          <h2 className="mb-8 text-2xl font-semibold sm:text-3xl">From discovery to certificate in 4 steps</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => <div key={s.title} className="card lift p-5"><div className="mb-3 flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-brand-700 text-white"><s.icon className="size-5" /></span><span className="tabular text-sm font-semibold text-slate-400">0{i + 1}</span></div><p className="font-semibold">{s.title}</p><p className="mt-1 text-sm text-slate-600">{s.body}</p></div>)}
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-4 py-16 md:px-8">
        <p className="text-xs font-semibold tracking-wider text-brand-700 uppercase">Platform</p>
        <h2 className="mb-8 text-2xl font-semibold sm:text-3xl">Everything your campus needs</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => <div key={f.title} className="card lift p-6"><div className="mb-4 grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-700"><f.icon className="size-6" /></div><p className="font-semibold">{f.title}</p><p className="mt-1 text-sm text-slate-600">{f.body}</p></div>)}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 md:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-gradient-to-r from-brand-800 to-brand-600 p-8 sm:flex-row sm:items-center sm:p-10">
          <div><h2 className="text-2xl font-semibold text-white">Ready to see it live?</h2><p className="mt-1 text-brand-50">One-click demo accounts for student, club and admin.</p></div>
          <Button href="/login" size="lg" className="bg-white !text-brand-800 hover:bg-brand-50" icon={<ArrowRight className="size-5" />}>Open the demo</Button>
        </div>
      </section>
      <footer className="border-t border-slate-100 py-6 text-center text-sm text-slate-500">© {new Date().getFullYear()} CampusOS · Built for smarter campuses</footer>
    </div>
  );
}
