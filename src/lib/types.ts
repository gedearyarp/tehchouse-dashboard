export type RequirementStatus = "draft" | "confirmed" | "revisi";

export interface Signoff {
  name: string;
  title: string | null;
  at: string;
  snapshot: Requirement[];
}

export interface Workspace {
  id: string;
  slug: string;
  client_name: string;
  logo_url: string | null;
  onboarding: Record<string, string>;
  signoff: Signoff | null;
  /** scrypt hash of the client password. Never send to the browser. */
  password_hash: string | null;
  password_updated_at: string | null;
  archived: boolean;
  created_at: string;
}

/** An objective groups key results and has dates for the timeline. */
export interface Objective {
  id: string;
  workspace_id: string;
  title: string;
  description: string;
  start_date: string | null;
  end_date: string | null;
  sort_order: number;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

/** A key result. Stored in dash_requirements, so it keeps the client review flow. */
export interface Requirement {
  id: string;
  workspace_id: string;
  objective_id: string | null;
  /** Legacy grouping label; mirrors the objective title. */
  module: string;
  /** 0 to 100. When set, replaces the progress worked out from linked tasks. */
  progress_override: number | null;
  title: string;
  description: string;
  tech_notes: string;
  status: RequirementStatus;
  sort_order: number;
  source_meeting_id: string | null;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: string;
  requirement_id: string;
  action: "setuju" | "revisi";
  comment: string | null;
  reviewer_name: string;
  reviewer_title: string | null;
  created_at: string;
}

export interface Question {
  id: string;
  question: string;
  answer: string | null;
  answered_by: string | null;
  answered_at: string | null;
  source_meeting_id: string | null;
  created_at: string;
}

export interface DocumentRow {
  id: string;
  name: string;
  storage_path: string;
  uploaded_by: string | null;
  created_at: string;
}

export interface Meeting {
  id: string;
  meeting_date: string;
  title: string;
  transcript: string;
  created_at: string;
}

export type TaskStatus = "backlog" | "todo" | "in_progress" | "needs_approval" | "done";

export type Department = "sales" | "delivery" | "content" | "research" | "finance" | "support";

export interface Task {
  id: string;
  workspace_id: string;
  title: string;
  description: string;
  status: TaskStatus;
  /** Display name, kept in sync with the team member. */
  /** Display names of all assignees, joined with ", ". */
  assignee: string | null;
  /** First assignee; kept for older readers. Use assignee_ids. */
  assignee_id: string | null;
  assignee_ids: string[];
  due_date: string | null;
  /** Linked key result. */
  requirement_id: string | null;
  /** Linked objective; set whenever the task links to a key result too. */
  objective_id: string | null;
  /** Set on work drafted by an agent. */
  department: Department | null;
  /** When a team member approved it. AI can never set this. */
  approved_at: string | null;
  /** What to change, from the last time it was sent back. */
  review_note: string;
  sort_order: number;
  completed_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface WeeklyReport {
  id: string;
  workspace_id: string;
  week_start: string;
  summary: string;
  done: string;
  in_progress: string;
  needs_from_client: string;
  next_week: string;
  status: "draft" | "published";
  published_at: string | null;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  nik: string | null;
  address: string | null;
  bank_account: string | null;
  color: string | null;
  active: boolean;
  created_at: string;
}

export interface ImportantLink {
  id: string;
  workspace_id: string;
  label: string;
  url: string;
  client_visible: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}
