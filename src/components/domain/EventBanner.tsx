import { CATEGORY_STYLE } from "@/lib/taxonomy";
import { cx } from "@/components/ui/kit";

/** Uploaded banner image, or a branded category gradient fallback. */
export function EventBanner({ banner, category, title, className, large }: { banner?: string | null; category: string; title: string; className?: string; large?: boolean }) {
  const style = CATEGORY_STYLE[category] ?? { emoji: "🎓", from: "#0f766e", to: "#115e59" };
  if (banner) return <img src={banner} alt={title} className={cx("w-full object-cover", className)} />;
  return (
    <div className={cx("relative w-full overflow-hidden", className)} style={{ background: `linear-gradient(135deg, ${style.from}, ${style.to})` }} aria-label={`${category} banner`}>
      <div className="absolute -top-10 -right-10 size-40 rounded-full bg-white/10" />
      <div className="absolute -bottom-12 left-1/3 size-32 rounded-full bg-white/5" />
      <span className={cx("absolute right-4 bottom-2 select-none", large ? "text-7xl" : "text-5xl")} aria-hidden>{style.emoji}</span>
      <span className="absolute top-3 left-4 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur">{category}</span>
    </div>
  );
}
