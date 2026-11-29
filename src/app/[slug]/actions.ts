"use server";

import { revalidatePath } from "next/cache";
import * as data from "@/lib/data";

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

// ---------- Klien ----------

export async function saveOnboarding(slug: string, fields: Record<string, string>) {
  return run(slug, async () => {
    await data.updateOnboarding(slug, fields);
  });
}

export async function answerQuestion(slug: string, id: string, answer: string, reviewer: Reviewer) {
  return run(slug, async () => {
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
  return run(slug, () => data.reviewRequirement(slug, id, action, reviewer, comment));
}

export async function signOff(slug: string, reviewer: Reviewer) {
  return run(slug, () => data.signOff(slug, reviewer));
}

export async function getUploadUrl(slug: string, filename: string) {
  return run(slug, () => data.createUploadUrl(slug, filename));
}

export async function registerDocument(slug: string, name: string, path: string, uploadedBy?: string) {
  return run(slug, () => data.registerDocument(slug, { name, path, uploaded_by: uploadedBy }));
}

// ---------- Tim (/dev) ----------

export async function saveRequirement(slug: string, input: data.RequirementInput) {
  return run(slug, async () => {
    await data.upsertRequirement(slug, input, "tim");
  });
}

export async function removeRequirement(slug: string, id: string) {
  return run(slug, () => data.deleteRequirement(slug, id));
}

export async function saveQuestion(slug: string, input: data.QuestionInput) {
  return run(slug, async () => {
    await data.upsertQuestion(slug, input);
  });
}

export async function removeQuestion(slug: string, id: string) {
  return run(slug, () => data.deleteQuestion(slug, id));
}

export async function saveMeeting(slug: string, input: { title: string; transcript: string; meeting_date?: string }) {
  return run(slug, async () => {
    await data.addMeeting(slug, input);
  });
}
