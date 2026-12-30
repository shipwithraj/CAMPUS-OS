import type { ChipTone } from "@/components/ui/kit";

export type MyReg = {
  id: number; code: string; status: "registered" | "attended" | "certificate" | "missed"; registeredAt: string; attendedAt: string | null; certificateId: string | null; passToken: string | null;
  event: { id: number; title: string; category: string; type: string; venue: string; startAt: string; endAt: string; clubName: string };
};
export const REG_STATUS: Record<MyReg["status"], { label: string; tone: ChipTone }> = {
  registered: { label: "Registered", tone: "blue" },
  attended: { label: "Attended", tone: "green" },
  certificate: { label: "Certificate Ready", tone: "amber" },
  missed: { label: "Missed", tone: "slate" },
};

