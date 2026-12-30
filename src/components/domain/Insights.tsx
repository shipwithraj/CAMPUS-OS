"use client";
import Link from "next/link";
import { useState } from "react";
import { Bot, Send, Sparkles } from "lucide-react";
import { Button, cx, EmptyState } from "@/components/ui/kit";
import { api, ApiError } from "@/lib/client";
import type { Insight } from "@/lib/types";

const TONE = { success: "border-l-violet-500", warning: "border-l-amber-500", danger: "border-l-red-500", info: "border-l-brand-600" };

export function InsightList({ insights, eventHref }: { insights: Insight[]; eventHref?: (id: number) => string }) {
  if (!insights.length) return <EmptyState title="No insights right now" hint="Insights appear as registrations and attendance come in." icon={<Sparkles className="size-6" />} />;
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {insights.map((i, idx) => (
        <div key={idx} className={cx("card border-l-4 p-4", TONE[i.tone])}>
          <p className="text-sm font-semibold text-slate-900">
            <span className="mr-1.5">{i.icon}</span>
            {i.eventId && eventHref ? <Link href={eventHref(i.eventId)} className="hover:text-brand-800 hover:underline">{i.title}</Link> : i.title}
          </p>
          <p className="mt-1 text-sm text-slate-600">{i.message}</p>
          {i.recommendation && <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700"><span className="font-semibold text-brand-800">Recommendation: </span>{i.recommendation}</p>}
        </div>
      ))}
    </div>
  );
}

const SUGGESTIONS = ["Which events are performing well?", "Which events are at risk?", "Most popular categories?", "Top clubs?", "How can we improve registrations?"];

export function AskAI() {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<{ q: string; a: string; source: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const ask = async (question: string) => {
    if (question.trim().length < 3) return setError("Ask a question with at least 3 characters.");
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ answer: string; source: string }>("/api/ai/ask", { body: { question } });
      setLog((l) => [{ q: question, a: res.answer, source: res.source }, ...l].slice(0, 5));
      setQ("");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not get an answer");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center gap-2">
        <div className="grid size-9 place-items-center rounded-xl bg-brand-700 text-white"><Bot className="size-5" /></div>
        <div>
          <h3 className="font-semibold">Ask the AI</h3>
          <p className="text-xs text-slate-500">Answers are grounded in live registration & attendance data.</p>
        </div>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void ask(q); }} className="flex gap-2">
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Which events are at risk?" aria-label="Ask a question" />
        <Button type="submit" loading={busy} icon={<Send className="size-4" />}>Ask</Button>
      </form>
      {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((s) => <button key={s} onClick={() => void ask(s)} disabled={busy} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800">{s}</button>)}
      </div>
      <div className="mt-4 space-y-3">
        {log.map((item, i) => (
          <div key={i} className="animate-fade-in rounded-xl border border-slate-100 bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-500">Q: {item.q}</p>
            <p className="mt-2 text-sm whitespace-pre-line text-slate-800">{item.a}</p>
            <p className="mt-2 text-[10px] tracking-wide text-slate-400 uppercase">{item.source === "groq" ? "Groq LLM · grounded in live analytics" : "Rule engine · live analytics"}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
