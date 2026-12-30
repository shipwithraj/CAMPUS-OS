"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BadgeCheck, Printer, XCircle } from "lucide-react";
import { Brand } from "@/components/shell/AppShell";
import { CertificateFrame, type CertificateData } from "@/components/domain/CertificateFrame";
import { Button, Card, ErrorState, Skeleton } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";
import { fmtDateTime } from "@/lib/client";

export default function VerifyCertificate() {
  const { id } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useApi<CertificateData & { status: string }>(`/api/certificates/${encodeURIComponent(id)}`);
  const [url, setUrl] = useState("");
  useEffect(() => setUrl(window.location.href), []);
  return (
    <div className="min-h-screen">
      <header className="no-print border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3"><Brand subtitle="Certificate verification" />{data && <Button onClick={() => window.print()} icon={<Printer className="size-4" />}>Download PDF</Button>}</div></header>
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        {loading ? <Skeleton className="aspect-[1.414/1] w-full rounded-2xl" /> : error ? (
          error.status === 404 || error.status === 400 ? (
            <Card className="flex flex-col items-center gap-2 border-red-200 p-10 text-center"><XCircle className="size-14 text-red-500" /><p className="text-2xl font-semibold text-red-700">NOT VERIFIED</p><p className="text-slate-600">{error.message}</p><p className="font-mono text-sm text-slate-500">{id}</p></Card>
          ) : <ErrorState message={error.message} onRetry={() => reload()} />
        ) : data && (
          <>
            <Card className="no-print flex flex-col items-center gap-3 border-emerald-200 bg-emerald-50/60 p-5 sm:flex-row">
              <BadgeCheck className="size-12 text-emerald-600" />
              <div className="flex-1 text-center sm:text-left">
                <p className="text-xl font-bold tracking-wide text-emerald-700">✓ {data.status}</p>
                <p className="text-sm text-slate-700">Issued to <b>{data.studentName}</b> for <b>{data.eventTitle}</b> by {data.organizer}. Issued {fmtDateTime(data.issuedAt)}.</p>
              </div>
              <p className="rounded-lg bg-white px-3 py-1.5 font-mono text-sm font-semibold">{data.certId}</p>
            </Card>
            <CertificateFrame cert={data} verifyUrl={url || `/verify/certificate/${data.certId}`} />
          </>
        )}
      </main>
    </div>
  );
}
