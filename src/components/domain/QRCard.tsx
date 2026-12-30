"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { QrCode } from "lucide-react";
import { Skeleton } from "@/components/ui/kit";
import { fmtDateTime } from "@/lib/client";

export function QRImage({ value, size = 180 }: { value: string; size?: number }) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    QRCode.toString(value, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0f172a", light: "#ffffff" } }).then(setSvg).catch(() => setSvg(null));
  }, [value]);
  if (!svg) return <Skeleton className="rounded-xl" />;
  return <div style={{ width: size, height: size }} className="[&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Digital entry pass: QR of the signed token + human-readable code. */
export function QRCard({ token, code, title, startAt, venue, holder }: { token: string; code: string; title: string; startAt: string; venue: string; holder?: string }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-2 bg-gradient-to-r from-brand-800 to-brand-600 px-5 py-3 text-white">
        <QrCode className="size-4" />
        <span className="text-sm font-semibold">Entry Pass</span>
        <span className="ml-auto text-xs opacity-80">Show at the venue</span>
      </div>
      <div className="flex flex-col items-center gap-4 p-5 sm:flex-row sm:items-center">
        <div className="rounded-2xl border border-slate-200 p-2"><QRImage value={token} size={168} /></div>
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="font-semibold text-slate-900">{title}</p>
          <p className="text-sm text-slate-500">{fmtDateTime(startAt)} · {venue}</p>
          {holder && <p className="mt-1 text-sm text-slate-600">Holder: <span className="font-medium">{holder}</span></p>}
          <div className="mt-3 inline-block rounded-xl border border-dashed border-brand-300 bg-brand-50 px-4 py-2">
            <p className="text-[10px] font-semibold tracking-wider text-brand-700 uppercase">Pass code</p>
            <p className="tabular font-mono text-lg font-bold tracking-widest text-brand-900">{code}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
