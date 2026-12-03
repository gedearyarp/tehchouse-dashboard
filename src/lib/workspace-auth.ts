import "server-only";
import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { STUDIO_COOKIE, isStudioToken } from "./studio-auth";
import type { Workspace } from "./types";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, keylen: number) => Promise<Buffer>;

/** Client access cookie lifetime. */
export const WORKSPACE_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
export const MIN_WORKSPACE_PASSWORD = 6;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 32);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) return false;
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** One cookie per workspace, keyed by id so renaming the link keeps people signed in. */
export function workspaceCookieName(ws: Pick<Workspace, "id">): string {
  return `th_ws_${ws.id.replace(/-/g, "")}`;
}

function secret(): string {
  const s = process.env.WORKSPACE_COOKIE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!s) throw new Error("No cookie secret configured");
  return s;
}

/** Bound to the current password hash, so changing the password signs everyone out. */
export function workspaceToken(ws: Pick<Workspace, "id" | "password_hash">): string {
  return createHmac("sha256", secret()).update(`${ws.id}:${ws.password_hash ?? ""}`).digest("hex");
}

export async function isStudioSession(): Promise<boolean> {
  return isStudioToken((await cookies()).get(STUDIO_COOKIE)?.value);
}

/** The team (studio password) can open every workspace; clients need that workspace's password. */
export async function hasWorkspaceAccess(ws: Pick<Workspace, "id" | "password_hash">): Promise<boolean> {
  if (await isStudioSession()) return true;
  if (!ws.password_hash) return false;
  const value = (await cookies()).get(workspaceCookieName(ws))?.value;
  if (!value) return false;
  const expected = workspaceToken(ws);
  return value.length === expected.length && timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}
