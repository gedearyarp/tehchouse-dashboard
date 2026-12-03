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

export interface Requirement {
  id: string;
  workspace_id: string;
  module: string;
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

export type TaskStatus = "backlog" | "todo" | "in_progress" | "done";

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
  requirement_id: string | null;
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
