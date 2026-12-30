import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export type Role = "student" | "club" | "admin";
export type ScheduleItem = { time: string; title: string };

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const clubs = pgTable("clubs", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description").notNull(),
  coordinator: text("coordinator").notNull(),
  focus: text("focus").notNull(),
  approved: boolean("approved").notNull().default(true),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").$type<Role>().notNull().default("student"),
    rollNo: text("roll_no"),
    department: text("department"),
    semester: integer("semester"),
    phone: text("phone"),
    interests: text("interests").array().notNull().default(sql`'{}'::text[]`),
    bio: text("bio"),
    points: integer("points").notNull().default(0),
    verificationStatus: text("verification_status").notNull().default("unverified"),
    suspended: boolean("suspended").notNull().default(false),
    clubId: integer("club_id").references(() => clubs.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("users_role_idx").on(t.role), index("users_points_idx").on(t.points)],
);

export const events = pgTable(
  "events",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    category: text("category").notNull(),
    type: text("type").notNull().default("Workshop"),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    clubId: integer("club_id")
      .notNull()
      .references(() => clubs.id, { onDelete: "cascade" }),
    venue: text("venue").notNull(),
    startAt: ts("start_at").notNull(),
    endAt: ts("end_at").notNull(),
    deadline: ts("deadline").notNull(),
    capacity: integer("capacity").notNull(),
    rules: text("rules").notNull().default(""),
    schedule: jsonb("schedule").$type<ScheduleItem[]>().notNull().default([]),
    banner: text("banner"),
    featured: boolean("featured").notNull().default(false),
    certificateEnabled: boolean("certificate_enabled").notNull().default(true),
    status: text("status").notNull().default("published"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("events_start_idx").on(t.startAt),
    index("events_category_idx").on(t.category),
    index("events_club_idx").on(t.clubId),
  ],
);

export const registrations = pgTable(
  "registrations",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    code: text("code").notNull().unique(),
    status: text("status").notNull().default("registered"),
    volunteer: boolean("volunteer").notNull().default(false),
    attendedAt: ts("attended_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("registrations_user_event_uq").on(t.userId, t.eventId),
    index("registrations_event_idx").on(t.eventId),
    index("registrations_created_idx").on(t.createdAt),
  ],
);

export const certificates = pgTable(
  "certificates",
  {
    id: serial("id").primaryKey(),
    certId: text("cert_id").notNull().unique(),
    registrationId: integer("registration_id")
      .notNull()
      .unique()
      .references(() => registrations.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    issuedAt: ts("issued_at").notNull().defaultNow(),
  },
  (t) => [index("certificates_user_idx").on(t.userId)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    message: text("message").notNull(),
    link: text("link"),
    read: boolean("read").notNull().default(false),
    dedupeKey: text("dedupe_key").unique(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

export const pointsLedger = pgTable(
  "points_ledger",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventId: integer("event_id").references(() => events.id, { onDelete: "set null" }),
    points: integer("points").notNull(),
    reason: text("reason").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("points_user_idx").on(t.userId)],
);

export const verificationRequests = pgTable(
  "verification_requests",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    rollNo: text("roll_no").notNull(),
    status: text("status").notNull().default("pending"),
    note: text("note"),
    createdAt: ts("created_at").notNull().defaultNow(),
    reviewedAt: ts("reviewed_at"),
  },
  (t) => [index("verification_status_idx").on(t.status)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull(),
});
