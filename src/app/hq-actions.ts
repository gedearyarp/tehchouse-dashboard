"use server";

import { revalidatePath } from "next/cache";
import * as data from "@/lib/data";
import { baseUrl } from "@/lib/constants";
import { requireStudio } from "@/lib/studio-session";

type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    await requireStudio();
    const result = await fn();
    revalidatePath("/");
    return { ok: true, data: result };
  } catch (e) {
    if (e instanceof data.UserError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export async function createClientWorkspace(clientName: string, slug?: string, password?: string) {
  return run(async () => {
    const ws = await data.createWorkspace(clientName, null, { slug, password });
    return { slug: ws.slug, clientUrl: `${baseUrl()}/${ws.slug}`, devUrl: `${baseUrl()}/${ws.slug}/dev`, hasPassword: !!ws.password_hash };
  });
}

export async function setClientPassword(id: string, password: string | null) {
  return run(() => data.setWorkspacePassword(id, password));
}

export async function setClientSlug(id: string, slug: string) {
  return run(() => data.setWorkspaceSlug(id, slug));
}

export async function archiveClientWorkspace(id: string, archived: boolean) {
  return run(() => data.setWorkspaceArchived(id, archived));
}

export async function saveTeamMember(input: data.TeamMemberInput) {
  return run(async () => {
    await data.upsertTeamMember(input);
  });
}

export async function removeTeamMember(id: string) {
  return run(() => data.deleteTeamMember(id));
}
