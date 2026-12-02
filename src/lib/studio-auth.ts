/**
 * Shared-password gate for internal pages (/ and /:slug/dev).
 * The cookie holds a hash of the password, so changing STUDIO_PASSWORD signs everyone out.
 * Works in both the edge (middleware) and Node runtimes.
 */
export const STUDIO_COOKIE = "th_studio";
export const STUDIO_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export async function studioToken(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(`tehchouse-studio:v1:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** False when STUDIO_PASSWORD isn't set: the gate fails closed. */
export async function isStudioToken(value: string | undefined): Promise<boolean> {
  const password = process.env.STUDIO_PASSWORD;
  if (!password || !value) return false;
  return safeEqual(value, await studioToken(password));
}

export async function isStudioPassword(input: string): Promise<boolean> {
  const password = process.env.STUDIO_PASSWORD;
  if (!password) return false;
  return safeEqual(await studioToken(input), await studioToken(password));
}

/** Only allow redirects back to our own paths. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/login")) return "/";
  return next;
}
