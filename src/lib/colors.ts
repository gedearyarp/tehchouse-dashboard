/** Member colors, chosen to stay readable on the dark background and apart from the orange/blue status colors. */
export const MEMBER_COLORS = [
  "#A78BFA", // violet
  "#34D399", // emerald
  "#F472B6", // pink
  "#FBBF24", // amber
  "#22D3EE", // cyan
  "#A3E635", // lime
  "#FB7185", // rose
  "#818CF8", // indigo
  "#2DD4BF", // teal
] as const;

export const FALLBACK_COLOR = "#8C8C8C";

export function isMemberColor(c: string | null | undefined): c is string {
  return !!c && /^#[0-9A-Fa-f]{6}$/.test(c);
}

/** First palette color nobody uses yet, cycling when all are taken. */
export function nextMemberColor(used: (string | null)[]): string {
  const taken = new Set(used.filter(Boolean).map((c) => c!.toUpperCase()));
  return MEMBER_COLORS.find((c) => !taken.has(c.toUpperCase())) ?? MEMBER_COLORS[used.length % MEMBER_COLORS.length];
}
