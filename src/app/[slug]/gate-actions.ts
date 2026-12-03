"use server";

import { cookies } from "next/headers";
import { getWorkspace } from "@/lib/data";
import { WORKSPACE_COOKIE_MAX_AGE, verifyPassword, workspaceCookieName, workspaceToken } from "@/lib/workspace-auth";

export type UnlockState = { error: string | null; ok?: boolean };

export async function unlockWorkspace(_prev: UnlockState, form: FormData): Promise<UnlockState> {
  const slug = String(form.get("slug") ?? "");
  const password = String(form.get("password") ?? "");
  const ws = await getWorkspace(slug);
  if (!ws || ws.archived || !ws.password_hash) return { error: "This workspace isn't open yet." };
  if (!(await verifyPassword(password, ws.password_hash))) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return { error: "Wrong password. Check the password our team sent you." };
  }
  (await cookies()).set(workspaceCookieName(ws), workspaceToken(ws), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: WORKSPACE_COOKIE_MAX_AGE,
  });
  return { error: null, ok: true };
}
