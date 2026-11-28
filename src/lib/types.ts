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
