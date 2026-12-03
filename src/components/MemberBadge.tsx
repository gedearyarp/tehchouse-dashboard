import { FALLBACK_COLOR } from "@/lib/colors";
import { initials } from "@/lib/initials";

/** Square initials badge in the member's color. */
export function MemberBadge({ name, color, size = "sm" }: { name: string; color?: string | null; size?: "sm" | "md" }) {
  const c = color || FALLBACK_COLOR;
  return (
    <span
      title={name}
      className={`inline-flex shrink-0 items-center justify-center border font-mono font-medium ${
        size === "md" ? "h-9 w-9 text-xs" : "h-6 min-w-6 px-1 text-[11px]"
      }`}
      style={{ color: c, borderColor: `${c}80`, backgroundColor: `${c}1F` }}
    >
      {initials(name)}
    </span>
  );
}
