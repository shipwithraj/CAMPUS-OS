"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { AlertCircle, Inbox, Loader2, RefreshCw, X, Clock } from "lucide-react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export { cx };

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900 shadow-sm",
  secondary: "bg-brand-50 text-brand-800 hover:bg-brand-100 active:bg-brand-200",
  outline: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100",
  ghost: "text-slate-600 hover:bg-slate-100 active:bg-slate-200",
  danger: "bg-red-600 text-white hover:bg-red-700 active:bg-red-800",
};
const SIZES = { sm: "h-8 px-3 text-xs", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-base" };

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof SIZES; loading?: boolean; href?: string; icon?: ReactNode };
export function Button({ variant = "primary", size = "md", loading, href, icon, className, children, disabled, ...rest }: BtnProps) {
  const cls = cx(
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition duration-150 focus-visible:ring-4 focus-visible:ring-brand-200 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60",
    VARIANTS[variant], SIZES[size], className,
  );
  const content = (
    <>
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </>
  );
  if (href) return <Link href={href} className={cls}>{content}</Link>;
  return <button className={cls} disabled={disabled || loading} {...rest}>{content}</button>;
}

export function Card({ className, children, hover }: { className?: string; children: ReactNode; hover?: boolean }) {
  return <div className={cx("card", hover && "lift", className)}>{children}</div>;
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: string; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="text-xs font-semibold tracking-wider text-brand-700 uppercase">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold text-slate-900 md:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const CHIP_TONES = {
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  brand: "bg-brand-50 text-brand-800 ring-brand-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
};
export type ChipTone = keyof typeof CHIP_TONES;
export function Chip({ tone = "slate", children, className }: { tone?: ChipTone; children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", CHIP_TONES[tone], className)}>{children}</span>;
}

const HEALTH: Record<string, { label: string; tone: ChipTone }> = {
  high_demand: { label: "🔥 High Demand", tone: "red" },
  healthy: { label: "🟢 Healthy", tone: "green" },
  low: { label: "🟡 Low Registration", tone: "amber" },
  at_risk: { label: "🔴 At Risk", tone: "red" },
  completed: { label: "✅ Completed", tone: "brand" },
  low_attendance: { label: "⚠️ Low Attendance", tone: "amber" },
  cancelled: { label: "Cancelled", tone: "slate" },
};
export function StatusChip({ health }: { health: string }) {
  const h = HEALTH[health] ?? HEALTH.healthy;
  return <Chip tone={health === "high_demand" ? "violet" : h.tone}>{h.label}</Chip>;
}
export const healthLabel = (h: string) => HEALTH[h]?.label ?? h;

export function ProgressBar({ value, max = 1, tone, className, showLabel }: { value: number; max?: number; tone?: "brand" | "amber" | "red" | "green"; className?: string; showLabel?: boolean }) {
  const pct = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0));
  const auto = tone ?? (pct >= 85 ? "red" : pct >= 50 ? "brand" : pct >= 25 ? "amber" : "red");
  const color = { brand: "bg-brand-600", amber: "bg-amber-500", red: pct >= 85 ? "bg-violet-600" : "bg-red-500", green: "bg-emerald-500" }[auto];
  const [w, setW] = useState(0);
  useEffect(() => {
    const t = requestAnimationFrame(() => setW(pct));
    return () => cancelAnimationFrame(t);
  }, [pct]);
  return (
    <div className={cx("flex items-center gap-2", className)}>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className={cx("h-full rounded-full transition-[width] duration-700 ease-out", color)} style={{ width: `${w}%` }} />
      </div>
      {showLabel && <span className="tabular w-10 text-right text-xs font-semibold text-slate-600">{Math.round(pct)}%</span>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("skeleton", className)} />;
}
export function SkeletonGrid({ count = 6, className = "h-64" }: { count?: number; className?: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, i) => <Skeleton key={i} className={cx("rounded-2xl", className)} />)}
    </div>
  );
}
export function SkeletonRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="card space-y-3 p-4">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-10" />)}
    </div>
  );
}

export function EmptyState({ title, hint, action, icon }: { title: string; hint?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center justify-center gap-2 border-dashed px-6 py-12 text-center">
      <div className="mb-1 grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">{icon ?? <Inbox className="size-6" />}</div>
      <p className="font-semibold text-slate-900">{title}</p>
      {hint && <p className="max-w-sm text-sm text-slate-500">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="card flex flex-col items-center gap-2 border-red-100 bg-red-50/40 px-6 py-10 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-red-100 text-red-600"><AlertCircle className="size-6" /></div>
      <p className="font-semibold text-slate-900">Couldn&apos;t load this section</p>
      <p className="max-w-sm text-sm text-slate-600">{message ?? "Something went wrong."}</p>
      {onRetry && <Button variant="outline" size="sm" icon={<RefreshCw className="size-3.5" />} onClick={onRetry} className="mt-2">Retry</Button>}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={cx("rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap transition", value === t.id ? "bg-brand-700 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100")}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="card w-full max-w-md animate-fade-in p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X className="size-5" /></button>
        </div>
        <div className="text-sm text-slate-600">{children}</div>
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmModal({ open, title, message, confirmLabel = "Confirm", danger, loading, onConfirm, onClose }: { open: boolean; title: string; message: ReactNode; confirmLabel?: string; danger?: boolean; loading?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={title} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant={danger ? "danger" : "primary"} loading={loading} onClick={onConfirm}>{confirmLabel}</Button></>}>
      {message}
    </Modal>
  );
}

type FieldWrap = { label?: string; error?: string; hint?: string };
export function Field({ label, error, hint, children }: FieldWrap & { children: ReactNode }) {
  return (
    <label className="block">
      {label && <span className="label">{label}</span>}
      {children}
      {error ? <span className="mt-1 block text-xs font-medium text-red-600">{error}</span> : hint ? <span className="mt-1 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}
export function Input({ label, error, hint, className, ...rest }: FieldWrap & InputHTMLAttributes<HTMLInputElement>) {
  return <Field label={label} error={error} hint={hint}><input className={cx("input", error && "input-error", className)} aria-invalid={!!error} {...rest} /></Field>;
}
export function Select({ label, error, hint, className, children, ...rest }: FieldWrap & SelectHTMLAttributes<HTMLSelectElement>) {
  return <Field label={label} error={error} hint={hint}><select className={cx("input", error && "input-error", className)} aria-invalid={!!error} {...rest}>{children}</select></Field>;
}
export function Textarea({ label, error, hint, className, ...rest }: FieldWrap & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <Field label={label} error={error} hint={hint}><textarea className={cx("input min-h-24", error && "input-error", className)} aria-invalid={!!error} {...rest} /></Field>;
}

export function useCountUp(target: number, duration = 700) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const initial = from.current;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const val = Math.round(initial + (target - initial) * (1 - Math.pow(1 - p, 3)));
      setV(val);
      if (p < 1) raf = requestAnimationFrame(step);
      else from.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return v;
}

export function StatCard({ label, value, icon, suffix, delta, deltaTone = "green", hint }: { label: string; value: number; icon?: ReactNode; suffix?: string; delta?: string; deltaTone?: ChipTone; hint?: string }) {
  const v = useCountUp(value);
  return (
    <div className="card lift p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        {icon && <div className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-700">{icon}</div>}
      </div>
      <p className="tabular mt-2 text-[32px] leading-none font-semibold text-slate-900">{v.toLocaleString("en-IN")}{suffix}</p>
      <div className="mt-3 flex min-h-5 items-center gap-2">
        {delta && <Chip tone={deltaTone}>{delta}</Chip>}
        {hint && <span className="text-xs text-slate-500">{hint}</span>}
      </div>
    </div>
  );
}

export function ChartCard({ title, subtitle, children, className, action }: { title: string; subtitle?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <div className={cx("card p-5", className)}>
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

export function Countdown({ to, label = "Closes in" }: { to: string | Date; label?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return <Chip tone="slate"><Clock className="size-3" /> …</Chip>;
  const ms = new Date(to).getTime() - now;
  if (ms <= 0) return <Chip tone="slate"><Clock className="size-3" /> Closed</Chip>;
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const text = d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${s}s`;
  return <Chip tone={d < 1 ? "red" : d < 3 ? "amber" : "brand"}><Clock className="size-3" /> <span className="tabular">{label} {text}</span></Chip>;
}

export function Spinner() {
  return <Loader2 className="size-5 animate-spin text-brand-700" />;
}
