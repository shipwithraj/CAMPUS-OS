export type EventStat = {
  id: number; title: string; category: string; type: string; venue: string; startAt: string; endAt: string; deadline: string;
  capacity: number; status: string; featured: boolean; banner: string | null; clubId: number; clubName: string;
  registered: number; attended: number; fill: number; attendanceRate: number | null; daysUntil: number; isPast: boolean; health: string;
};
export type Recommendation = {
  id: number; title: string; category: string; type: string; venue: string; startAt: string; deadline: string; capacity: number;
  registered: number; clubName: string; health: string; banner: string | null; matchScore: number; reasons: string[];
};
export type Insight = { icon: string; tone: "success" | "warning" | "danger" | "info"; title: string; message: string; recommendation?: string; eventId?: number };
