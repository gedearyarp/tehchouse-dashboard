import type { Department, RequirementStatus, TaskStatus } from "./types";

export type DetailField = {
  key: string;
  label: string;
  placeholder?: string;
  long?: boolean;
  /** Shown on the client Overview. Everything else stays on /dev only. */
  public: boolean;
  /** Shown as its own titled section on the client Overview, with bullets rendered. */
  section?: boolean;
};

/** Client details, filled in by the team on /dev. Stored in dash_workspaces.onboarding. */
export const DETAIL_FIELDS: DetailField[] = [
  { key: "project_summary", label: "Project summary", placeholder: "What we're building and why, in 2–3 sentences", long: true, public: true },
  { key: "company_name", label: "Company name", public: true },
  { key: "industry", label: "Industry", public: true },
  { key: "locations", label: "Areas or branches", placeholder: "e.g. Jakarta, Bandung, Surabaya", public: true },
  { key: "users_count", label: "Expected number of users", placeholder: "e.g. 50", public: true },
  { key: "pic_name", label: "Main contact", public: true },
  { key: "pic_title", label: "Contact's role", public: true },
  { key: "current_tools", label: "Tools they use today", placeholder: "e.g. Excel, WhatsApp groups", long: true, public: true },
  {
    key: "needs_from_client",
    label: "What we need from you",
    placeholder: "Materials, access and decisions the client owes us, one per line starting with -",
    long: true,
    public: true,
    section: true,
  },
  { key: "out_of_scope", label: "Not included", placeholder: "What this project doesn't cover, one per line starting with -", long: true, public: true, section: true },
  { key: "key_terms", label: "Key terms", placeholder: "Words the client and team should read the same way", long: true, public: true, section: true },
  { key: "pic_phone", label: "Contact's WhatsApp", placeholder: "+62 8xx", public: false },
  { key: "pic_email", label: "Contact's email", public: false },
  { key: "notes", label: "Internal notes", long: true, public: false },
];

/** Kept for the MCP tool and older code paths. */
export const ONBOARDING_FIELDS = DETAIL_FIELDS;

export function publicDetails(onboarding: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of DETAIL_FIELDS) if (f.public && onboarding[f.key]?.trim()) out[f.key] = onboarding[f.key];
  return out;
}

export const STATUS_LABEL: Record<RequirementStatus, string> = {
  draft: "Needs review",
  confirmed: "Confirmed",
  revisi: "Changes requested",
};

export const STATUS_CLASS: Record<RequirementStatus, string> = {
  draft: "border-line-strong text-ink-2",
  confirmed: "border-blue/50 bg-blue/10 text-blue",
  revisi: "border-orange/50 bg-orange/10 text-orange",
};

export const TASK_COLUMNS: { key: TaskStatus; label: string }[] = [
  { key: "backlog", label: "Backlog" },
  { key: "todo", label: "To do" },
  { key: "in_progress", label: "In progress" },
  { key: "needs_approval", label: "Needs approval" },
  { key: "done", label: "Done" },
];

/** Status dot on the board and in Workload. */
export const TASK_DOT: Record<TaskStatus, string> = {
  backlog: "bg-ink-4",
  todo: "bg-ink-2",
  in_progress: "bg-orange",
  needs_approval: "border-2 border-orange",
  done: "bg-blue",
};

export const DEPARTMENTS: { key: Department; label: string }[] = [
  { key: "sales", label: "Sales" },
  { key: "delivery", label: "Delivery" },
  { key: "content", label: "Content" },
  { key: "research", label: "Research" },
  { key: "finance", label: "Finance" },
  { key: "support", label: "Support" },
];

export function baseUrl(): string {
  return (process.env.NEXT_PUBLIC_BASE_URL ?? "https://dashboard.tehchouse.com").replace(/\/$/, "");
}
