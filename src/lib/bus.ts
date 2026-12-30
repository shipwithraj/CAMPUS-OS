import { EventEmitter } from "events";
import type { Role } from "@/db/schema";

export type BusMessage = {
  type: string;
  userId?: number;
  roles?: Role[];
  data: Record<string, unknown>;
};

const g = globalThis as typeof globalThis & { __campusBus?: EventEmitter };
export const bus: EventEmitter = g.__campusBus ?? new EventEmitter();
bus.setMaxListeners(0);
g.__campusBus = bus;

/** Real-time publish (Socket.IO-equivalent rooms: user-targeted, role-targeted or broadcast). */
export function publish(message: BusMessage) {
  bus.emit("message", { ...message, at: new Date().toISOString() });
}
