import type { Task, TaskStatus } from "./types";

type Approval = Pick<Task, "approved_at" | "review_note">;

/** What a column change does to the approval. Shared by the server and the board's instant updates. */
export function approvalOnMove(from: TaskStatus, to: TaskStatus): Partial<Approval> {
  if (from === to) return {};
  // A resubmitted draft starts a fresh review.
  if (to === "needs_approval") return { approved_at: null, review_note: "" };
  // Done keeps the stamp; any other column means the work is open again.
  return to === "done" ? {} : { approved_at: null };
}

export function awaitingApproval(t: Pick<Task, "status" | "approved_at">): boolean {
  return t.status === "needs_approval" && !t.approved_at;
}

/** Why AI may not make this change, or null when it may. People approve; agents only draft. */
export function aiBlockReason(
  existing: Pick<Task, "status" | "department" | "approved_at"> | null,
  input: { status?: TaskStatus; department?: Task["department"] },
): string | null {
  if (existing?.approved_at) return "This task is already approved, so AI can't change it. Ask the team to reopen it.";
  if (existing?.status === "needs_approval" && input.status && input.status !== "needs_approval") {
    return "This task is waiting for approval. Only a team member can approve it or send it back.";
  }
  if (existing?.department && input.department === null) return "AI can't remove the department from an agent task.";
  if (input.status === "done" && (input.department ?? existing?.department)) {
    return "Agent tasks can't be marked done by AI. Move it to needs_approval and assign the approver.";
  }
  return null;
}
