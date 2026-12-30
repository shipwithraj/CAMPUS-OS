export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: Record<string, string>) {
    super(message);
  }
}

/** Single fetch wrapper: JSON body, cookie auth, envelope unwrapping, error normalization, 401 broadcast. */
export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? (opts.body ? "POST" : "GET"),
      headers: opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "Network error — check your connection and retry.");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    if (res.status === 401 && typeof window !== "undefined") window.dispatchEvent(new Event("campus:unauthorized"));
    throw new ApiError(res.status, json?.message ?? `Request failed (${res.status})`, json?.details);
  }
  return json.data as T;
}

const IST = { timeZone: "Asia/Kolkata" } as const;
export const fmtDate = (d: string | Date) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", ...IST });
export const fmtShort = (d: string | Date) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...IST });
export const fmtTime = (d: string | Date) => new Date(d).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", ...IST });
export const fmtDateTime = (d: string | Date) => `${fmtDate(d)}, ${fmtTime(d)}`;
export const dayParts = (d: string | Date) => {
  const date = new Date(d);
  return {
    day: date.toLocaleDateString("en-IN", { day: "2-digit", ...IST }),
    month: date.toLocaleDateString("en-IN", { month: "short", ...IST }).toUpperCase(),
    weekday: date.toLocaleDateString("en-IN", { weekday: "short", ...IST }),
  };
};
export function timeAgo(d: string | Date) {
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return fmtShort(d);
}
export const toLocalInput = (d: string | Date) => {
  const date = new Date(d);
  const off = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - off).toISOString().slice(0, 16);
};
