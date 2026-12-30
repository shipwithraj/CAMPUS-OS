"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from "lucide-react";
import { api } from "@/lib/client";
import type { Role } from "@/db/schema";

export type User = {
  id: number; name: string; email: string; role: Role; rollNo: string | null; department: string | null; semester: number | null;
  phone: string | null; interests: string[]; bio: string | null; points: number; verificationStatus: string; suspended: boolean; clubId: number | null;
};
type Club = { id: number; name: string; coordinator: string; description: string; focus: string } | null;
type AuthState = {
  user: User | null; club: Club; unread: number; ready: boolean;
  setUnread: (fn: (n: number) => number) => void; refresh: () => Promise<User | null>;
  login: (email: string, password: string) => Promise<User>; logout: () => Promise<void>;
};
type ToastTone = "success" | "error" | "info" | "warning";
type Toast = { id: number; tone: ToastTone; title: string; body?: string };
export type LiveMessage = { type: string; userId?: number; data: Record<string, unknown>; at: string };

const AuthCtx = createContext<AuthState | null>(null);
const ToastCtx = createContext<(tone: ToastTone, title: string, body?: string) => void>(() => {});
const LiveCtx = createContext<{ subscribe: (fn: (m: LiveMessage) => void) => () => void; connected: boolean }>({ subscribe: () => () => {}, connected: false });

export const useAuth = () => useContext(AuthCtx)!;
export const useToast = () => useContext(ToastCtx);
export const useLive = () => useContext(LiveCtx);

/** Subscribe to realtime messages of given types. */
export function useLiveEvent(types: string[], fn: (m: LiveMessage) => void) {
  const { subscribe } = useLive();
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  const key = types.join(",");
  useEffect(() => subscribe((m) => key.split(",").includes(m.type) && ref.current(m)), [subscribe, key]);
}

function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((tone: ToastTone, title: string, body?: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, tone, title, body }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  const icon = { success: CheckCircle2, error: XCircle, info: Info, warning: AlertTriangle };
  const color = { success: "text-emerald-600", error: "text-red-600", info: "text-brand-700", warning: "text-amber-600" };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="no-print pointer-events-none fixed right-4 bottom-20 z-[100] flex w-[min(92vw,380px)] flex-col gap-2 md:bottom-4" aria-live="polite">
        {toasts.map((t) => {
          const Icon = icon[t.tone];
          return (
            <div key={t.id} className="card pointer-events-auto flex animate-fade-in items-start gap-3 p-3.5">
              <Icon className={`mt-0.5 size-5 shrink-0 ${color[t.tone]}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                {t.body && <p className="mt-0.5 text-sm text-slate-600">{t.body}</p>}
              </div>
              <button aria-label="Dismiss" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} className="rounded p-0.5 text-slate-400 hover:text-slate-700">
                <X className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

function LiveProvider({ userId, children }: { userId: number | null; children: ReactNode }) {
  const listeners = useRef(new Set<(m: LiveMessage) => void>());
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const es = new EventSource("/api/stream");
    es.addEventListener("ready", () => setConnected(true));
    es.addEventListener("message", (e) => {
      try {
        const msg = JSON.parse((e as MessageEvent).data) as LiveMessage;
        listeners.current.forEach((fn) => fn(msg));
      } catch {}
    });
    es.onerror = () => setConnected(false);
    return () => es.close();
  }, [userId]);
  const subscribe = useCallback((fn: (m: LiveMessage) => void) => {
    listeners.current.add(fn);
    return () => {
      listeners.current.delete(fn);
    };
  }, []);
  return <LiveCtx.Provider value={{ subscribe, connected }}>{children}</LiveCtx.Provider>;
}

function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [club, setClub] = useState<Club>(null);
  const [unread, setUnreadState] = useState(0);
  const [ready, setReady] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const me = await api<{ user: User; unread: number; club: Club }>("/api/auth/me");
      setUser(me.user);
      setClub(me.club);
      setUnreadState(me.unread);
      return me.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setReady(true);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const onUnauthorized = () => setUser(null);
    window.addEventListener("campus:unauthorized", onUnauthorized);
    return () => window.removeEventListener("campus:unauthorized", onUnauthorized);
  }, [refresh]);
  const login = useCallback(
    async (email: string, password: string) => {
      await api("/api/auth/login", { body: { email, password } });
      const u = await refresh();
      if (!u) throw new Error("Login failed");
      return u;
    },
    [refresh],
  );
  const logout = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => null);
    setUser(null);
    setClub(null);
  }, []);
  const setUnread = useCallback((fn: (n: number) => number) => setUnreadState((n) => Math.max(0, fn(n))), []);
  return (
    <AuthCtx.Provider value={{ user, club, unread, ready, setUnread, refresh, login, logout }}>
      <LiveProvider userId={user?.id ?? null}>{children}</LiveProvider>
    </AuthCtx.Provider>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <AuthProvider>{children}</AuthProvider>
    </ToastProvider>
  );
}
