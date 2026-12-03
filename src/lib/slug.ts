/** "PT JISS Indonesia Sejahtera" -> "jiss-sejahtera". Shared by the server and the create form. */
export function suggestSlug(clientName: string): string {
  const base = clientName
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\b(pt|cv|tbk|indonesia)\b/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .join("-");
  return base || "client";
}

/** Readable random password without look-alike characters. Browser only. */
export function generatePassword(length = 10): string {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}
