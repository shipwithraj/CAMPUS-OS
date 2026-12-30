import type { ScheduleItem } from "@/db/schema";
import { CATEGORIES, EVENT_TYPES } from "@/lib/taxonomy";
import { validator } from "@/lib/validate";

/** Validates create/update payloads for events. */
export function parseEventInput(body: Record<string, unknown>, creating: boolean) {
  const v = validator(body);
  const title = v.str("title", { required: true, min: 5, max: 120, label: "Title" });
  const description = v.str("description", { required: true, min: 20, max: 4000, label: "Description" });
  const category = v.str("category", { required: true, label: "Category" });
  const type = v.str("type", { required: true, label: "Type" });
  const venue = v.str("venue", { required: true, min: 2, max: 120, label: "Venue" });
  const capacity = v.int("capacity", { required: true, min: 10, max: 2000, label: "Capacity" });
  const startAt = v.date("startAt", { required: true, label: "Start time" });
  const endAt = v.date("endAt", { required: true, label: "End time" });
  const deadline = v.date("deadline", { required: true, label: "Registration deadline" });
  const rules = v.str("rules", { max: 2000 }) ?? "";
  const banner = v.str("banner", { max: 1_200_000 });
  const certificateEnabled = v.bool("certificateEnabled") ?? true;
  if (category && !(CATEGORIES as readonly string[]).includes(category)) v.fail("category", "Choose a valid category");
  if (type && !(EVENT_TYPES as readonly string[]).includes(type)) v.fail("type", "Choose a valid event type");
  if (startAt && endAt && endAt <= startAt) v.fail("endAt", "End time must be after the start time");
  if (deadline && startAt && deadline > startAt) v.fail("deadline", "Deadline must be before the event starts");
  if (creating && startAt && startAt.getTime() < Date.now()) v.fail("startAt", "Start time must be in the future");
  const schedule: ScheduleItem[] = Array.isArray(body.schedule)
    ? (body.schedule as ScheduleItem[]).filter((s) => s && s.time && s.title).map((s) => ({ time: String(s.time).slice(0, 10), title: String(s.title).slice(0, 120) }))
    : [];
  v.done();
  return { title: title!, description: description!, category: category!, type: type!, venue: venue!, capacity: capacity!, startAt: startAt!, endAt: endAt!, deadline: deadline!, rules, banner: banner ?? null, schedule, certificateEnabled, tags: [category!, type!] };
}
