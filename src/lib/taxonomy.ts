export const CATEGORIES = [
  "AI/ML",
  "Web Development",
  "Coding",
  "Cyber Security",
  "Robotics",
  "Cloud & DevOps",
  "Design",
  "Entrepreneurship",
  "Cultural",
  "Photography",
  "Sports",
  "Social Impact",
] as const;

export const EVENT_TYPES = ["Workshop", "Seminar", "Talk", "Competition", "Hackathon", "Fest", "Social"] as const;
export const DEPARTMENTS = ["IT", "CE", "CS", "EC", "ME"] as const;

export const POINTS = { register: 10, attend: 50, workshop: 75, volunteer: 100 } as const;

export const CATEGORY_STYLE: Record<string, { emoji: string; from: string; to: string }> = {
  "AI/ML": { emoji: "🤖", from: "#0f766e", to: "#0e7490" },
  "Web Development": { emoji: "🌐", from: "#0369a1", to: "#0f766e" },
  Coding: { emoji: "💻", from: "#134e4a", to: "#1d4ed8" },
  "Cyber Security": { emoji: "🛡️", from: "#1e293b", to: "#0f766e" },
  Robotics: { emoji: "🦾", from: "#7c2d12", to: "#b45309" },
  "Cloud & DevOps": { emoji: "☁️", from: "#1e40af", to: "#0891b2" },
  Design: { emoji: "🎨", from: "#9d174d", to: "#7c3aed" },
  Entrepreneurship: { emoji: "🚀", from: "#4338ca", to: "#0f766e" },
  Cultural: { emoji: "🎭", from: "#be123c", to: "#d97706" },
  Photography: { emoji: "📷", from: "#334155", to: "#64748b" },
  Sports: { emoji: "🏏", from: "#15803d", to: "#0f766e" },
  "Social Impact": { emoji: "🩸", from: "#b91c1c", to: "#e11d48" },
};
