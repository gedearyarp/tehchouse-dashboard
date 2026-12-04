import { Link2 } from "lucide-react";
import { linkProvider } from "@/lib/link-providers";

/** Brand tile for a link: the provider's logo on its brand colour, or a plain link icon. */
export function LinkLogo({ url, size = 36 }: { url: string; size?: number }) {
  const { icon } = linkProvider(url);
  const glyph = Math.round(size * 0.5);
  if (!icon) {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center border border-line-strong bg-surface-2 text-ink-3"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <Link2 size={glyph} />
      </span>
    );
  }
  const hex = `#${icon.hex}`;
  const light = luminance(icon.hex) > 0.6;
  const dark = luminance(icon.hex) < 0.08;
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${dark ? "border border-line-strong" : ""}`}
      style={{ width: size, height: size, background: hex }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" width={glyph} height={glyph} fill={light ? "#111" : "#fff"}>
        <path d={icon.path} />
      </svg>
    </span>
  );
}

function luminance(hex: string) {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
