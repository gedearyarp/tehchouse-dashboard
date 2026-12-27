"use server";

import { revalidatePath } from "next/cache";
import * as data from "@/lib/data";
import { hasWorkspaceAccess } from "@/lib/workspace-auth";

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

async function run<T>(slug: string, fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const result = await fn();
    revalidatePath(`/${slug}`);
    revalidatePath(`/${slug}/dev`);
    return { ok: true, data: result };
  } catch (e) {
    if (e instanceof data.UserError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

type Reviewer = { name: string; title?: string | null };

/** Client actions: need that workspace's password (or a team session). */
async function client<T>(slug: string, fn: () => Promise<T>): Promise<ActionResult<T>> {
  const ws = await data.getWorkspace(slug);
  if (!ws || !(await hasWorkspaceAccess(ws))) {
    return { ok: false, error: "Your session has expired. Reload the page and enter the password again." };
  }
  return run(slug, fn);
}

/** Team actions from the /dev page. /dev is open by link, so these need no password. */
async function team<T>(slug: string, fn: () => Promise<T>): Promise<ActionResult<T>> {
  return run(slug, fn);
}

// ---------- Klien ----------

export async function saveOnboarding(slug: string, fields: Record<string, string>) {
  return team(slug, async () => {
    await data.updateOnboarding(slug, fields);
  });
}

export async function answerQuestion(slug: string, id: string, answer: string, reviewer: Reviewer) {
  return team(slug, async () => {
    if (!reviewer.name?.trim()) throw new data.UserError("Enter your name before answering");
    await data.upsertQuestion(slug, { id, answer, answered_by: reviewer.name });
  });
}

export async function reviewRequirement(
  slug: string,
  id: string,
  action: "setuju" | "revisi",
  reviewer: Reviewer,
  comment?: string,
) {
  return client(slug, () => data.reviewRequirement(slug, id, action, reviewer, comment));
}

export async function signOff(slug: string, reviewer: Reviewer) {
  return client(slug, () => data.signOff(slug, reviewer));
}

export async function getUploadUrl(slug: string, filename: string) {
  return team(slug, () => data.createUploadUrl(slug, filename));
}

export async function registerDocument(slug: string, name: string, path: string, uploadedBy?: string) {
  return team(slug, () => data.registerDocument(slug, { name, path, uploaded_by: uploadedBy }));
}

// ---------- Tim (/dev) ----------

export async function saveObjective(slug: string, input: data.ObjectiveInput) {
  return team(slug, async () => {
    await data.upsertObjective(slug, input, "team");
  });
}

export async function removeObjective(slug: string, id: string) {
  return team(slug, () => data.deleteObjective(slug, id));
}

export async function saveLink(slug: string, input: data.LinkInput) {
  return team(slug, async () => {
    await data.upsertLink(slug, input);
  });
}

export async function removeLink(slug: string, id: string) {
  return team(slug, () => data.deleteLink(slug, id));
}

export async function saveRequirement(slug: string, input: data.RequirementInput) {
  return team(slug, async () => {
    await data.upsertRequirement(slug, input, "tim");
  });
}

export async function removeRequirement(slug: string, id: string) {
  return team(slug, () => data.deleteRequirement(slug, id));
}

export async function saveQuestion(slug: string, input: data.QuestionInput) {
  return team(slug, async () => {
    await data.upsertQuestion(slug, input);
  });
}

export async function removeQuestion(slug: string, id: string) {
  return team(slug, () => data.deleteQuestion(slug, id));
}

export async function saveMeeting(slug: string, input: { title: string; transcript: string; meeting_date?: string }) {
  return team(slug, async () => {
    await data.addMeeting(slug, input);
  });
}

// ---------- Team: client details ----------

export async function saveDetails(slug: string, fields: Record<string, string>) {
  return team(slug, async () => {
    await data.updateOnboarding(slug, fields);
  });
}

// ---------- Team: Kanban ----------

export async function saveTask(slug: string, input: data.TaskInput) {
  return team(slug, async () => {
    await data.upsertTask(slug, input, "team");
  });
}

export async function moveTask(slug: string, id: string, status: data.TaskInput["status"], sortOrder: number) {
  return team(slug, async () => {
    await data.upsertTask(slug, { id, status, sort_order: sortOrder }, "team");
  });
}

export async function reviewTaskAction(slug: string, id: string, input: Parameters<typeof data.reviewTask>[2]) {
  return team(slug, () => data.reviewTask(slug, id, input));
}

export async function removeTask(slug: string, id: string) {
  return team(slug, () => data.deleteTask(slug, id));
}

export async function bulkUpdateTasksAction(slug: string, ids: string[], patch: data.BulkTaskPatch) {
  return team(slug, () => data.bulkUpdateTasks(slug, ids, patch));
}

export async function bulkDeleteTasksAction(slug: string, ids: string[]) {
  return team(slug, () => data.bulkDeleteTasks(slug, ids));
}

// ---------- Team: weekly reports ----------

export async function suggestReport(slug: string, weekStart: string) {
  return team(slug, () => data.suggestWeeklyReport(slug, weekStart));
}

export async function saveReport(slug: string, input: data.WeeklyReportInput) {
  return team(slug, async () => {
    const r = await data.saveWeeklyReport(slug, input, "team");
    return r.id;
  });
}

export async function publishReport(slug: string, id: string, published: boolean) {
  return team(slug, () => data.setWeeklyReportPublished(slug, id, published));
}

export async function removeReport(slug: string, id: string) {
  return team(slug, () => data.deleteWeeklyReport(slug, id));
}
