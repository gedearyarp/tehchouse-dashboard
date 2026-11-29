import type { RequirementStatus } from "./types";

export const ONBOARDING_FIELDS: { key: string; label: string; placeholder?: string; long?: boolean }[] = [
  { key: "company_name", label: "Company name" },
  { key: "industry", label: "Industry" },
  { key: "pic_name", label: "Contact person" },
  { key: "pic_title", label: "Contact's role" },
  { key: "pic_phone", label: "Contact's WhatsApp", placeholder: "+62 8xx" },
  { key: "pic_email", label: "Contact's email" },
  { key: "users_count", label: "Expected number of users", placeholder: "e.g. 50" },
  { key: "locations", label: "Areas or branches", placeholder: "e.g. Jakarta, Bandung, Surabaya" },
  { key: "current_tools", label: "Tools you use today", placeholder: "e.g. Excel, WhatsApp groups", long: true },
  { key: "notes", label: "Anything else we should know", long: true },
];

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

export function baseUrl(): string {
  return (process.env.NEXT_PUBLIC_BASE_URL ?? "https://dashboard.tehchouse.com").replace(/\/$/, "");
}
