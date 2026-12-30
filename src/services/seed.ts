import { sql } from "drizzle-orm";
import { db } from "@/db";
import { certificates, clubs, events, notifications, pointsLedger, registrations, settings, users, verificationRequests } from "@/db/schema";
import { hashPassword } from "@/lib/auth";
import { CATEGORIES, POINTS } from "@/lib/taxonomy";

const DAY = 86_400_000;
const HOUR = 3_600_000;

export const DEMO = {
  student: { email: "student@campusos.in", password: "Student@123" },
  club: { email: "club@campusos.in", password: "Club@123" },
  admin: { email: "admin@campusos.in", password: "Admin@123" },
};

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CLUBS = [
  { key: "coding", name: "Coding Club", focus: "Coding", coordinator: "Prof. Nirav Bhatt", email: DEMO.club.email, description: "Competitive programming, hackathons and full-stack development for every skill level." },
  { key: "ai", name: "AI & ML Club", focus: "AI/ML", coordinator: "Dr. Kavita Raval", email: "aiml@campusos.in", description: "Hands-on machine learning, deep learning and GenAI projects with industry mentors." },
  { key: "robotics", name: "Robotics Club", focus: "Robotics", coordinator: "Prof. Hardik Panchal", email: "robotics@campusos.in", description: "Build bots, drones and IoT systems; represent the college at national robotics meets." },
  { key: "cyber", name: "Cyber Security Club", focus: "Cyber Security", coordinator: "Prof. Mehul Trivedi", email: "cyber@campusos.in", description: "CTFs, ethical hacking labs and security awareness drives across campus." },
  { key: "ecell", name: "Entrepreneurship Cell", focus: "Entrepreneurship", coordinator: "Dr. Shalini Mehta", email: "ecell@campusos.in", description: "Pitch days, founder talks and incubation support for student startups." },
  { key: "cultural", name: "Cultural Club", focus: "Cultural", coordinator: "Prof. Rina Desai", email: "cultural@campusos.in", description: "Music, dance, theatre and the annual Spandan cultural fest." },
  { key: "photo", name: "Photography Club", focus: "Photography", coordinator: "Prof. Jignesh Solanki", email: "photo@campusos.in", description: "Photo walks, editing workshops and campus storytelling through the lens." },
  { key: "sports", name: "Sports Club", focus: "Sports", coordinator: "Mr. Vikram Chauhan", email: "sports@campusos.in", description: "Inter-department leagues, fitness sessions and university tournaments." },
] as const;

type EvSeed = [string, string, string, string, string, number, number, number, number, boolean?];
// title, category, type, club, venue, dayOffset, startHour, capacity, fillTarget, certificate
const EVENTS: EvSeed[] = [
  ["Python for Beginners Workshop", "Coding", "Workshop", "coding", "Lab 104", -84, 10, 60, 0.9],
  ["AI & Machine Learning Workshop", "AI/ML", "Workshop", "ai", "Seminar Hall A", -76, 10, 120, 0.95],
  ["Cyber Security Awareness Seminar", "Cyber Security", "Seminar", "cyber", "Auditorium", -70, 11, 200, 0.45],
  ["Robotics Competition", "Robotics", "Competition", "robotics", "Robotics Arena, Workshop Block", -63, 9, 80, 0.85],
  ["Startup Pitch Day", "Entrepreneurship", "Competition", "ecell", "Auditorium", -58, 14, 150, 0.7],
  ["Open Mic Night", "Cultural", "Social", "cultural", "Open Air Amphitheatre", -52, 18, 100, 0.8, false],
  ["Heritage Photo Walk: Old Ahmedabad", "Photography", "Workshop", "photo", "Main Gate Assembly Point", -47, 7, 40, 0.9],
  ["Web Development Bootcamp", "Web Development", "Workshop", "coding", "Lab 201", -42, 10, 80, 1],
  ["Tech Quiz", "Coding", "Competition", "coding", "Seminar Hall B", -35, 15, 100, 0.6],
  ["Blood Donation Camp", "Social Impact", "Social", "cultural", "Medical Centre Hall", -30, 9, 150, 0.55],
  ["Ethical Hacking CTF", "Cyber Security", "Hackathon", "cyber", "Lab 305", -26, 10, 60, 0.95],
  ["Classical Dance Evening", "Cultural", "Social", "cultural", "Auditorium", -21, 18, 180, 0.6, false],
  ["Deep Learning with PyTorch", "AI/ML", "Workshop", "ai", "Lab 104", -17, 10, 50, 1],
  ["Cricket League Finals", "Sports", "Competition", "sports", "Main Ground", -12, 8, 120, 0.7],
  ["Git & GitHub Masterclass", "Coding", "Workshop", "coding", "Lab 201", -8, 14, 70, 0.75],
  ["Product Management 101", "Entrepreneurship", "Talk", "ecell", "Seminar Hall A", -5, 15, 90, 0.35],
  ["Arduino & IoT Hands-on", "Robotics", "Workshop", "robotics", "Lab 108", -3, 10, 50, 0.8],
  ["Inter-College Chess Championship", "Sports", "Competition", "sports", "Indoor Sports Complex", 0, -2, 64, 0.8],
  ["GenAI Bootcamp", "AI/ML", "Workshop", "ai", "Seminar Hall A", 3, 10, 100, 0.92],
  ["Network Security Seminar", "Cyber Security", "Seminar", "cyber", "Seminar Hall B", 4, 11, 150, 0.2],
  ["Cloud & DevOps Day", "Cloud & DevOps", "Talk", "coding", "Seminar Hall B", 5, 10, 150, 0.12],
  ["UI/UX Design Sprint", "Design", "Workshop", "coding", "Lab 201", 6, 10, 60, 0.7],
  ["Yoga & Wellness Morning", "Sports", "Social", "sports", "Indoor Sports Complex", 7, 7, 80, 0.3, false],
  ["Computer Vision Hands-on Lab", "AI/ML", "Workshop", "ai", "Lab 104", 8, 10, 60, 0.6],
  ["Startup Founders Fireside Chat", "Entrepreneurship", "Talk", "ecell", "Auditorium", 9, 16, 200, 0.28],
  ["Hackathon 2026", "Coding", "Hackathon", "coding", "Central Library Innovation Hub", 10, 9, 120, 1],
  ["Data Structures Revision Marathon", "Coding", "Workshop", "coding", "Lab 305", 11, 10, 90, 0.48],
  ["Drone Racing Challenge", "Robotics", "Competition", "robotics", "Main Ground", 12, 9, 80, 0.88],
  ["Kaggle Competition Kickstart", "AI/ML", "Workshop", "ai", "Lab 305", 13, 14, 50, 0.7],
  ["React & Next.js Workshop", "Web Development", "Workshop", "coding", "Lab 104", 14, 10, 80, 0.55],
  ["Photography Contest: Campus Life", "Photography", "Competition", "photo", "Open Air Amphitheatre", 15, 10, 80, 0.45],
  ["LLM Agents Meetup", "AI/ML", "Talk", "ai", "Seminar Hall A", 17, 15, 120, 0.4],
  ["Inter-Department Football Cup", "Sports", "Competition", "sports", "Main Ground", 18, 8, 120, 0.65],
  ["Cultural Fest – Spandan 2026", "Cultural", "Fest", "cultural", "Main Ground", 21, 11, 180, 0.88],
  ["Women in Tech Summit", "Coding", "Talk", "coding", "Auditorium", 23, 10, 200, 0.42],
  ["Bug Bounty Bootcamp", "Cyber Security", "Workshop", "cyber", "Lab 305", 24, 10, 60, 0.65],
  ["Business Model Canvas Workshop", "Entrepreneurship", "Workshop", "ecell", "Seminar Hall A", 26, 14, 70, 0.5],
  ["AI Ethics Panel Discussion", "AI/ML", "Talk", "ai", "Auditorium", 28, 15, 200, 0.15],
  ["Portrait Lighting Masterclass", "Photography", "Workshop", "photo", "Media Lab", 30, 11, 40, 0.75],
  ["Line Follower Bot Race", "Robotics", "Competition", "robotics", "Robotics Arena, Workshop Block", 33, 10, 60, 0.35],
  ["Blood Donation Camp – Winter Drive", "Social Impact", "Social", "cultural", "Medical Centre Hall", 35, 9, 150, 0.1],
  ["Navratri Garba Night", "Cultural", "Social", "cultural", "Main Ground", 38, 19, 200, 0.6, false],
  ["Full Stack Project Expo", "Web Development", "Fest", "coding", "Exhibition Hall", 40, 10, 150, 0.22],
];

const FEATURED = new Set(["GenAI Bootcamp", "Hackathon 2026", "Cultural Fest – Spandan 2026", "Drone Racing Challenge"]);

const FIRST = ["Aarav", "Priya", "Ishita", "Rohan", "Ananya", "Krish", "Sneha", "Arjun", "Diya", "Vivaan", "Kavya", "Aditya", "Meera", "Harsh", "Riya", "Yash", "Nisha", "Dhruv", "Pooja", "Karan", "Tanvi", "Parth", "Aditi", "Jay", "Khushi", "Manav", "Shreya", "Neel", "Isha", "Om", "Avni", "Siddharth", "Hetvi", "Kunal", "Janvi", "Rahul", "Nidhi", "Varun", "Zara", "Aryan"];
const LAST = ["Shah", "Patel", "Desai", "Verma", "Iyer", "Mehta", "Joshi", "Nair", "Reddy", "Sharma", "Trivedi", "Pandya", "Rao", "Gupta", "Kulkarni", "Chauhan", "Bhatt", "Menon", "Kapoor", "Parikh", "Solanki", "Thakkar", "Pillai", "Agarwal"];
const DEPTS = ["IT", "CE", "CS", "EC", "ME"];
const TECH = ["AI/ML", "Web Development", "Coding", "Cyber Security", "Cloud & DevOps", "Design"];

function description(title: string, category: string, type: string, club: string) {
  const lead: Record<string, string> = {
    Workshop: `A hands-on ${category} workshop where you build alongside mentors and leave with a working project.`,
    Seminar: `An expert-led seminar on ${category} covering real-world case studies and career paths.`,
    Talk: `An interactive session with industry speakers sharing practical insights on ${category}.`,
    Competition: `A competitive ${category} challenge with prizes, certificates and bragging rights for the top teams.`,
    Hackathon: `A 24-hour ${category} hackathon: form teams, solve real campus problems and pitch to judges.`,
    Fest: `The flagship ${category} celebration of the semester with performances, stalls and showcases.`,
    Social: `A community event open to every student — come together, contribute and connect.`,
  };
  return `${title} by ${club}. ${lead[type] ?? lead.Talk} Open to all departments; bring your college ID card.`;
}

function rules(type: string) {
  const base = ["Carry your college ID card and QR pass.", "Report 15 minutes before the start time."];
  if (type === "Workshop") base.push("Bring a laptop with the pre-requisite software installed.");
  if (type === "Hackathon") base.push("Teams of 2–4 members.", "All code must be written during the event.");
  if (type === "Competition") base.push("Judges' decision is final.");
  return base.join("\n");
}

function schedule(type: string, hour: number) {
  const h = (o: number) => `${String((hour + o + 24) % 24).padStart(2, "0")}:00`;
  if (type === "Hackathon")
    return [{ time: h(0), title: "Check-in & team formation" }, { time: h(1), title: "Problem statements released" }, { time: h(6), title: "Mentor round" }, { time: h(10), title: "Final pitches & judging" }];
  return [{ time: h(0), title: "Registration & welcome" }, { time: h(1), title: type === "Workshop" ? "Hands-on session" : "Main session" }, { time: h(2), title: "Q&A and wrap-up" }];
}

/** Wipes and reseeds the database with a realistic, internally consistent dataset. */
export async function seedDatabase() {
  const rand = rng(2026);
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
  const now = Date.now();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const istMidnight = today.getTime() - 5.5 * HOUR;

  await db.execute(sql`truncate table certificates, notifications, points_ledger, verification_requests, registrations, events, users, clubs, settings restart identity cascade`);

  const clubRows = await db.insert(clubs).values(CLUBS.map((c) => ({ name: c.name, description: c.description, coordinator: c.coordinator, focus: c.focus }))).returning();
  const clubId = (key: string) => clubRows[CLUBS.findIndex((c) => c.key === key)].id;

  const studentHash = hashPassword("Campus@123");
  const clubHash = hashPassword(DEMO.club.password);
  await db.insert(users).values([
    { name: "Dr. Rajesh Khanna", email: DEMO.admin.email, passwordHash: hashPassword(DEMO.admin.password), role: "admin" },
    ...CLUBS.map((c, i) => ({ name: `${c.name} (${c.coordinator})`, email: c.email, passwordHash: clubHash, role: "club" as const, clubId: clubRows[i].id })),
  ]);

  const names = new Set<string>(["Aarav Shah"]);
  while (names.size < 160) names.add(`${pick(FIRST)} ${pick(LAST)}`);
  const studentValues = [...names].map((name, i) => {
    const demo = i === 0;
    const dept = demo ? "IT" : pick(DEPTS);
    const techHeavy = ["IT", "CE", "CS"].includes(dept);
    const count = 2 + Math.floor(rand() * 3);
    const interests = new Set<string>();
    while (interests.size < count) interests.add(techHeavy && rand() < 0.65 ? pick(TECH) : pick(CATEGORIES));
    const roll = `220160116${String(i + 1).padStart(3, "0")}`;
    return {
      name,
      email: demo ? DEMO.student.email : `${name.toLowerCase().replace(/[^a-z]+/g, ".")}${i}@campusos.in`,
      passwordHash: demo ? hashPassword(DEMO.student.password) : studentHash,
      role: "student" as const,
      rollNo: roll,
      department: dept,
      semester: demo ? 6 : 2 + Math.floor(rand() * 7),
      phone: `9${Math.floor(100000000 + rand() * 899999999)}`,
      interests: demo ? ["AI/ML", "Web Development", "Coding"] : [...interests],
      bio: demo ? "Full-stack developer exploring GenAI. Loves hackathons and building tools for campus." : null,
      verificationStatus: demo ? "pending" : i % 4 === 0 ? "approved" : i % 9 === 0 ? "pending" : "unverified",
    };
  });
  const students = await db.insert(users).values(studentValues).returning();
  const demoStudent = students[0];
  const others = students.slice(1);

  const eventValues = EVENTS.map(([title, category, type, club, venue, offset, hour, capacity, , cert]) => {
    const startAt = offset === 0 ? new Date(now - 2 * HOUR) : new Date(istMidnight + offset * DAY + hour * HOUR);
    const duration = type === "Hackathon" ? 12 : type === "Fest" ? 8 : 3;
    const endAt = new Date(startAt.getTime() + (offset === 0 ? 6 : duration) * HOUR);
    const deadline = new Date(startAt.getTime() - (offset <= 3 && offset > 0 ? 18 : 24) * HOUR);
    return {
      title, category, type, venue, capacity, startAt, endAt, deadline,
      tags: [category, type],
      clubId: clubId(club),
      description: description(title, category, type, CLUBS.find((c) => c.key === club)!.name),
      rules: rules(type),
      schedule: schedule(type, offset === 0 ? new Date(now - 2 * HOUR).getUTCHours() : hour),
      featured: FEATURED.has(title),
      certificateEnabled: cert !== false,
      createdAt: new Date(startAt.getTime() - 40 * DAY),
    };
  });
  const eventRows = await db.insert(events).values(eventValues).returning();
  const byTitle = (t: string) => eventRows.find((e) => e.title === t)!;

  type RegSeed = { userId: number; eventId: number; code: string; status: string; volunteer: boolean; attendedAt: Date | null; createdAt: Date };
  const regs: RegSeed[] = [];
  const codeSet = new Set<string>();
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const code = () => {
    let c = "";
    do c = `CE-${Array.from({ length: 4 }, () => A[Math.floor(rand() * A.length)]).join("")}-${Array.from({ length: 4 }, () => A[Math.floor(rand() * A.length)]).join("")}`;
    while (codeSet.has(c));
    codeSet.add(c);
    return c;
  };
  const regTime = (ev: (typeof eventRows)[number]) => {
    const from = ev.startAt.getTime() - 35 * DAY;
    const to = Math.min(ev.deadline.getTime(), now - HOUR);
    return new Date(from + rand() * Math.max(HOUR, to - from));
  };

  const demoPlan: Record<string, "attended" | "registered"> = {
    "AI & Machine Learning Workshop": "attended",
    "Web Development Bootcamp": "attended",
    "Open Mic Night": "attended",
    "Tech Quiz": "registered",
    "GenAI Bootcamp": "registered",
    "UI/UX Design Sprint": "registered",
  };

  EVENTS.forEach((seedRow, idx) => {
    const ev = eventRows[idx];
    const fill = seedRow[8];
    const isPast = ev.endAt.getTime() < now;
    const ongoing = !isPast && ev.startAt.getTime() < now;
    const demoStatus = demoPlan[ev.title];
    const target = Math.min(others.length + (demoStatus ? 1 : 0), Math.round(ev.capacity * fill)) - (demoStatus ? 1 : 0);
    const weighted = others
      .map((s) => ({ s, w: rand() + (s.interests.includes(ev.category) ? 1 : 0) }))
      .sort((a, b) => b.w - a.w)
      .slice(0, target)
      .map((x) => x.s);
    const attendRate = 0.55 + rand() * 0.4;
    const lowAttendance = ["Product Management 101", "Classical Dance Evening"].includes(ev.title);
    const rate = lowAttendance ? 0.56 + rand() * 0.05 : Math.max(0.66, attendRate);
    const attendCount = Math.round(weighted.length * rate);
    weighted.forEach((s, i) => {
      const attended = isPast ? i < attendCount : ongoing ? rand() < 0.5 : false;
      regs.push({
        userId: s.id, eventId: ev.id, code: code(), status: attended ? "attended" : "registered",
        volunteer: attended && rand() < 0.05,
        attendedAt: attended ? new Date(ev.startAt.getTime() + rand() * HOUR) : null,
        createdAt: regTime(ev),
      });
    });
    if (demoStatus) {
      regs.push({
        userId: demoStudent.id, eventId: ev.id, code: code(), status: demoStatus, volunteer: false,
        attendedAt: demoStatus === "attended" ? new Date(ev.startAt.getTime() + 10 * 60_000) : null,
        createdAt: regTime(ev),
      });
    }
  });

  const regRows: (typeof registrations.$inferSelect)[] = [];
  for (let i = 0; i < regs.length; i += 1000) regRows.push(...(await db.insert(registrations).values(regs.slice(i, i + 1000)).returning()));

  const evMap = new Map(eventRows.map((e) => [e.id, e]));
  const ledger: (typeof pointsLedger.$inferInsert)[] = [];
  const certs: (typeof certificates.$inferInsert)[] = [];
  const notes: (typeof notifications.$inferInsert)[] = [];
  const certCodes = new Set<string>();
  const year = new Date().getFullYear();
  for (const r of regRows) {
    const ev = evMap.get(r.eventId)!;
    ledger.push({ userId: r.userId, eventId: ev.id, points: POINTS.register, reason: "Registered for event", createdAt: r.createdAt });
    const recent = r.createdAt.getTime() > now - 10 * DAY || r.userId === demoStudent.id;
    if (recent) notes.push({ userId: r.userId, type: "registration", title: "Registration confirmed", message: `Your registration for ${ev.title} is confirmed.`, link: `/events/${ev.id}`, read: r.createdAt.getTime() < now - 3 * DAY, createdAt: r.createdAt });
    if (r.status !== "attended" || !r.attendedAt) continue;
    let total = POINTS.attend;
    ledger.push({ userId: r.userId, eventId: ev.id, points: POINTS.attend, reason: "Attended event", createdAt: r.attendedAt });
    if (ev.type === "Workshop") {
      total += POINTS.workshop;
      ledger.push({ userId: r.userId, eventId: ev.id, points: POINTS.workshop, reason: "Workshop completion bonus", createdAt: r.attendedAt });
    }
    if (r.volunteer) {
      total += POINTS.volunteer;
      ledger.push({ userId: r.userId, eventId: ev.id, points: POINTS.volunteer, reason: "Volunteer bonus", createdAt: r.attendedAt });
    }
    if (ev.certificateEnabled) {
      let cid = "";
      do cid = `CERT-${year}-${Array.from({ length: 5 }, () => A[Math.floor(rand() * A.length)]).join("")}`;
      while (certCodes.has(cid));
      certCodes.add(cid);
      certs.push({ certId: cid, registrationId: r.id, userId: r.userId, eventId: ev.id, issuedAt: r.attendedAt });
      if (recent) notes.push({ userId: r.userId, type: "certificate", title: "Certificate ready", message: `Your certificate for ${ev.title} is ready.`, link: `/verify/certificate/${cid}`, read: r.userId !== demoStudent.id, createdAt: new Date(r.attendedAt.getTime() + HOUR) });
    }
    if (recent) notes.push({ userId: r.userId, type: "attendance", title: "Attendance confirmed", message: `Attendance confirmed for ${ev.title}. +${total} points.`, link: "/student/attendance", read: true, createdAt: r.attendedAt });
  }
  const genai = byTitle("GenAI Bootcamp");
  const time = genai.startAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  notes.push(
    { userId: demoStudent.id, type: "reminder", title: "Event reminder", message: `GenAI Bootcamp starts on ${genai.startAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })} at ${time}, ${genai.venue}.`, link: `/events/${genai.id}`, createdAt: new Date(now - 2 * HOUR) },
    { userId: demoStudent.id, type: "deadline", title: "Deadline approaching", message: `Registration for Cloud & DevOps Day closes soon — only a few days left.`, link: `/events/${byTitle("Cloud & DevOps Day").id}`, createdAt: new Date(now - 5 * HOUR) },
    { userId: demoStudent.id, type: "verification", title: "Verification submitted", message: "Your roll number verification request is pending admin review.", link: "/verification", read: true, createdAt: new Date(now - 2 * DAY) },
  );

  for (let i = 0; i < ledger.length; i += 1000) await db.insert(pointsLedger).values(ledger.slice(i, i + 1000));
  for (let i = 0; i < certs.length; i += 1000) await db.insert(certificates).values(certs.slice(i, i + 1000));
  for (let i = 0; i < notes.length; i += 1000) await db.insert(notifications).values(notes.slice(i, i + 1000));
  await db.execute(sql`update users u set points = coalesce((select sum(points) from points_ledger p where p.user_id = u.id), 0)`);

  await db.insert(verificationRequests).values(
    students
      .filter((s) => s.verificationStatus !== "unverified")
      .map((s, i) => ({
        userId: s.id,
        rollNo: s.rollNo!,
        status: s.verificationStatus,
        createdAt: new Date(now - (i % 20) * DAY - 3 * HOUR),
        reviewedAt: s.verificationStatus === "approved" ? new Date(now - (i % 20) * DAY + DAY) : null,
      })),
  );
  await db.insert(settings).values({
    key: "system",
    value: { institution: "Government Engineering College, Gandhinagar", academicYear: "2025–26", registrationOpen: true, autoCertificates: true, reminderHours: 24 },
  });
  return { clubs: clubRows.length, students: students.length, events: eventRows.length, registrations: regRows.length, certificates: certs.length, notifications: notes.length };
}
