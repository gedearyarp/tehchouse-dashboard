import "server-only";
import { publicDetails } from "./constants";
import { progressMap } from "./okr";
import type { WorkspaceBundle } from "./data";

/**
 * Everything the client page shows, with internal fields removed. Used by the client page and by the
 * client preview on /dev, so both always match. Anything returned here is sent to the browser.
 */
export function toClientView(bundle: WorkspaceBundle) {
  const { workspace } = bundle;
  const requirements = bundle.requirements.map((r) => ({
    ...r,
    tech_notes: "",
    source_meeting_id: null,
    updated_by: "",
  }));
  const objectives = bundle.objectives.map((o) => ({ ...o, updated_by: "" }));
  // Progress is worked out from tasks here; the tasks themselves never leave the server.
  const progress = progressMap(bundle.objectives, bundle.requirements, bundle.tasks);
  return {
    details: publicDetails(workspace.onboarding),
    objectives,
    requirements,
    reviews: bundle.reviews,
    progress,
    signoff: workspace.signoff ? { ...workspace.signoff, snapshot: [] } : null,
    reports: bundle.weeklyReports.filter((r) => r.status === "published").map((r) => ({ ...r, updated_by: "" })),
    links: bundle.links.filter((l) => l.client_visible),
  };
}

export type ClientView = ReturnType<typeof toClientView>;
