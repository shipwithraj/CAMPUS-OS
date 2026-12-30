"use client";
import { Award, Download, ShieldCheck } from "lucide-react";
import { Button, Card, Chip, EmptyState, ErrorState, PageHeader, SkeletonGrid } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";
import { fmtDate } from "@/lib/client";

type Cert = { certId: string; issuedAt: string; eventId: number; eventTitle: string; category: string; eventDate: string; organizer: string };

export default function Certificates() {
  const { data, error, loading, reload } = useApi<Cert[]>("/api/certificates");
  return (
    <>
      <PageHeader eyebrow="Certificates" title="Your digital certificates" subtitle="Each certificate carries a unique ID and a QR code anyone can verify publicly." />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? <SkeletonGrid count={3} className="h-48" /> : data.length === 0 ? (
        <EmptyState title="No certificates yet" hint="Certificates are issued automatically when your attendance is verified." icon={<Award className="size-6" />} action={<Button href="/student/discover" size="sm">Find events</Button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((c) => (
            <Card key={c.certId} hover className="flex flex-col gap-3 p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="grid size-11 place-items-center rounded-xl bg-amber-50 text-amber-600"><Award className="size-6" /></div>
                <Chip tone="green"><ShieldCheck className="size-3" />Verified</Chip>
              </div>
              <div><p className="font-semibold">{c.eventTitle}</p><p className="text-xs text-slate-500">{c.organizer} · {fmtDate(c.eventDate)}</p></div>
              <p className="rounded-lg bg-slate-50 px-3 py-2 font-mono text-sm font-semibold tracking-wide text-slate-700">{c.certId}</p>
              <div className="mt-auto flex gap-2">
                <Button size="sm" href={`/verify/certificate/${c.certId}`} icon={<Download className="size-3.5" />} className="flex-1">View & download</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
