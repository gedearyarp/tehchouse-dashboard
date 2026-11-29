import type { RequirementStatus } from "./types";

export const ONBOARDING_FIELDS: { key: string; label: string; placeholder?: string; long?: boolean }[] = [
  { key: "company_name", label: "Nama perusahaan" },
  { key: "industry", label: "Bidang usaha" },
  { key: "pic_name", label: "Nama PIC" },
  { key: "pic_title", label: "Jabatan PIC" },
  { key: "pic_phone", label: "No. WhatsApp PIC", placeholder: "08xx" },
  { key: "pic_email", label: "Email PIC" },
  { key: "users_count", label: "Perkiraan jumlah user", placeholder: "misal 50" },
  { key: "locations", label: "Area atau cabang", placeholder: "misal Jakarta, Bandung, Surabaya" },
  { key: "current_tools", label: "Tools yang dipakai sekarang", placeholder: "misal Excel, grup WhatsApp", long: true },
  { key: "notes", label: "Catatan lain", long: true },
];

export const STATUS_LABEL: Record<RequirementStatus, string> = {
  draft: "Perlu review",
  confirmed: "Confirmed",
  revisi: "Revisi",
};

export const STATUS_CLASS: Record<RequirementStatus, string> = {
  draft: "border-line-strong text-ink-2",
  confirmed: "border-blue/50 bg-blue/10 text-blue",
  revisi: "border-orange/50 bg-orange/10 text-orange",
};

export function baseUrl(): string {
  return (process.env.NEXT_PUBLIC_BASE_URL ?? "https://dashboard.tehchouse.com").replace(/\/$/, "");
}
