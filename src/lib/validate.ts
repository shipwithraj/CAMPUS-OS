import { HttpError } from "./http";

type StrOpts = { required?: boolean; min?: number; max?: number; label?: string; pattern?: RegExp; patternMsg?: string };
type NumOpts = { required?: boolean; min?: number; max?: number; label?: string };

/** Minimal schema-less validator that collects field errors and throws 422 on done(). */
export function validator(body: Record<string, unknown>) {
  const errors: Record<string, string> = {};
  const label = (key: string, l?: string) => l ?? key;

  return {
    errors,
    str(key: string, o: StrOpts = {}): string | undefined {
      const raw = body[key];
      const value = typeof raw === "string" ? raw.trim() : raw == null ? "" : String(raw).trim();
      if (!value) {
        if (o.required) errors[key] = `${label(key, o.label)} is required`;
        return undefined;
      }
      if (o.min && value.length < o.min) errors[key] = `${label(key, o.label)} must be at least ${o.min} characters`;
      else if (o.max && value.length > o.max) errors[key] = `${label(key, o.label)} must be at most ${o.max} characters`;
      else if (o.pattern && !o.pattern.test(value)) errors[key] = o.patternMsg ?? `${label(key, o.label)} is invalid`;
      return value;
    },
    int(key: string, o: NumOpts = {}): number | undefined {
      const raw = body[key];
      if (raw === undefined || raw === null || raw === "") {
        if (o.required) errors[key] = `${label(key, o.label)} is required`;
        return undefined;
      }
      const n = Number(raw);
      if (!Number.isInteger(n)) errors[key] = `${label(key, o.label)} must be a whole number`;
      else if (o.min !== undefined && n < o.min) errors[key] = `${label(key, o.label)} must be ≥ ${o.min}`;
      else if (o.max !== undefined && n > o.max) errors[key] = `${label(key, o.label)} must be ≤ ${o.max}`;
      return n;
    },
    date(key: string, o: { required?: boolean; label?: string } = {}): Date | undefined {
      const raw = body[key];
      if (!raw) {
        if (o.required) errors[key] = `${label(key, o.label)} is required`;
        return undefined;
      }
      const d = new Date(String(raw));
      if (Number.isNaN(d.getTime())) errors[key] = `${label(key, o.label)} is not a valid date`;
      return d;
    },
    arr(key: string): string[] | undefined {
      const raw = body[key];
      if (raw === undefined) return undefined;
      if (!Array.isArray(raw)) {
        errors[key] = `${key} must be a list`;
        return undefined;
      }
      return raw.map((x) => String(x).trim()).filter(Boolean);
    },
    bool(key: string): boolean | undefined {
      const raw = body[key];
      return raw === undefined ? undefined : Boolean(raw);
    },
    fail(key: string, message: string) {
      errors[key] = message;
    },
    done() {
      if (Object.keys(errors).length) throw new HttpError(422, Object.values(errors)[0], errors);
    },
  };
}
