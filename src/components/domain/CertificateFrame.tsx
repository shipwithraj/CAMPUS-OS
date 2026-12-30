"use client";
import { fmtDate } from "@/lib/client";
import { QRImage } from "./QRCard";

export type CertificateData = { certId: string; issuedAt: string; studentName: string; rollNo: string | null; department: string | null; eventTitle: string; eventDate: string; venue: string; organizer: string; coordinator: string };

export function CertificateFrame({ cert, verifyUrl }: { cert: CertificateData; verifyUrl: string }) {
  return (
    <div className="print-area card relative mx-auto aspect-[1.414/1] w-full max-w-4xl overflow-hidden bg-white p-3 sm:p-5">
      <div className="relative flex h-full flex-col items-center justify-between rounded-xl border-[3px] border-double border-brand-700 p-4 text-center sm:p-10">
        <div className="pointer-events-none absolute inset-0 opacity-[0.04]" style={{ background: "radial-gradient(circle at 20% 20%, #0f766e 0, transparent 40%), radial-gradient(circle at 80% 80%, #0f766e 0, transparent 40%)" }} />
        <div>
          <p className="text-[10px] font-semibold tracking-[0.3em] text-brand-700 uppercase sm:text-xs">CampusOS · Government Engineering College</p>
          <h2 className="mt-2 font-serif text-xl font-bold text-slate-900 sm:text-4xl">Certificate of Participation</h2>
        </div>
        <div className="space-y-1 sm:space-y-2">
          <p className="text-xs text-slate-500 sm:text-sm">This is to certify that</p>
          <p className="font-serif text-2xl font-bold text-brand-800 sm:text-5xl">{cert.studentName}</p>
          <p className="text-xs text-slate-500 sm:text-sm">{cert.rollNo && `Roll No. ${cert.rollNo}`}{cert.department && ` · ${cert.department} Department`}</p>
          <p className="text-xs text-slate-600 sm:text-base">has successfully participated in</p>
          <p className="text-base font-semibold text-slate-900 sm:text-2xl">{cert.eventTitle}</p>
          <p className="text-xs text-slate-500 sm:text-sm">organised by {cert.organizer} on {fmtDate(cert.eventDate)} at {cert.venue}</p>
        </div>
        <div className="flex w-full items-end justify-between gap-2">
          <div className="text-left">
            <p className="font-serif text-sm italic text-slate-700 sm:text-lg">{cert.coordinator}</p>
            <div className="my-1 h-px w-24 bg-slate-400 sm:w-40" />
            <p className="text-[10px] text-slate-500 sm:text-xs">Faculty Coordinator, {cert.organizer}</p>
          </div>
          <div className="flex flex-col items-center">
            <QRImage value={verifyUrl} size={72} />
            <p className="mt-1 font-mono text-[10px] font-semibold text-slate-700 sm:text-xs">{cert.certId}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
