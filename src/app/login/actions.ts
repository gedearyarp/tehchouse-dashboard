"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  STUDIO_COOKIE,
  STUDIO_COOKIE_MAX_AGE,
  isStudioPassword,
  safeNext,
  studioToken,
} from "@/lib/studio-auth";

export type LoginState = { error: string | null };

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const password = String(form.get("password") ?? "");
  const next = safeNext(String(form.get("next") ?? "/"));
  if (!process.env.STUDIO_PASSWORD) {
    return { error: "The studio password hasn't been set up yet. Add STUDIO_PASSWORD in Vercel, then redeploy." };
  }
  if (!(await isStudioPassword(password))) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return { error: "Wrong password." };
  }
  (await cookies()).set(STUDIO_COOKIE, await studioToken(password), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: STUDIO_COOKIE_MAX_AGE,
  });
  redirect(next);
}

export async function logout() {
  (await cookies()).delete(STUDIO_COOKIE);
  redirect("/login");
}
