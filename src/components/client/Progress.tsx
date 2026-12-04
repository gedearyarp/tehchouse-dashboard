/** Thin progress bar with the percentage. value null means nothing to measure yet. */
export function ProgressBar({
  value,
  label,
  size = "sm",
  className = "",
}: {
  value: number | null;
  label?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const v = value ?? 0;
  const done = value === 100;
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div
        className={`relative flex-1 bg-line ${size === "md" ? "h-1.5" : "h-1"}`}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value ?? undefined}
        aria-label={label ?? "Progress"}
      >
        <div className={`absolute inset-y-0 left-0 ${done ? "bg-blue" : "bg-orange"}`} style={{ width: `${v}%` }} />
      </div>
      <span className={`w-10 shrink-0 text-right font-mono text-xs ${value === null ? "text-ink-4" : done ? "text-blue" : "text-ink-2"}`}>
        {value === null ? "0%" : `${value}%`}
      </span>
    </div>
  );
}
