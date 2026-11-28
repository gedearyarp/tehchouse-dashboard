import Link from "next/link";
import { notFound } from "next/navigation";
import { getWorkspaceBundle } from "@/lib/data";
import { baseUrl } from "@/lib/constants";
import { DevMeetings, DevOnboarding, DevPrd } from "@/components/dev/DevPanels";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "prd", label: "PRD" },
  { key: "onboarding", label: "Onboarding" },
  { key: "meetings", label: "Meetings" },
] as const;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const bundle = await getWorkspaceBundle(slug);
  return { title: bundle ? `[dev] ${bundle.workspace.client_name}` : "TEHC HOUSE" };
}

export default async function DevPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { slug } = await params;
  const { tab: tabParam } = await searchParams;
  const bundle = await getWorkspaceBundle(slug, { includeMeetings: true });
  if (!bundle) notFound();
  const { workspace, requirements, reviews, questions, documents, meetings } = bundle;
  const tab = TABS.some((t) => t.key === tabParam) ? tabParam : "prd";
  const counts = {
    confirmed: requirements.filter((r) => r.status === "confirmed").length,
    revisi: requirements.filter((r) => r.status === "revisi").length,
    openQuestions: questions.filter((q) => !q.answer).length,
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <header className="mb-6">
        <p className="text-xs font-semibold tracking-widest text-neutral-500">TEHC HOUSE · DEV</p>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-2xl font-semibold">{workspace.client_name}</h1>
          <Link href={`/${slug}`} className="text-sm underline" target="_blank">
            Lihat halaman klien
          </Link>
        </div>
        <p className="mt-2 text-sm text-neutral-500">
          {counts.confirmed}/{requirements.length} Confirmed · {counts.revisi} Revisi · {counts.openQuestions} pertanyaan
          belum dijawab
          {workspace.signoff ? ` · sign-off oleh ${workspace.signoff.name}` : ""}
        </p>
        <p className="mt-1 font-mono text-xs text-neutral-400">
          slug: {slug} · link klien: {baseUrl()}/{slug}
        </p>
      </header>

      <nav className="mb-6 flex gap-1 border-b border-neutral-200">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/${slug}/dev?tab=${t.key}`}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
              tab === t.key ? "border-neutral-900 text-neutral-900" : "border-transparent text-neutral-500 hover:text-neutral-800"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "onboarding" ? (
        <DevOnboarding slug={slug} onboarding={workspace.onboarding} questions={questions} documents={documents} />
      ) : tab === "meetings" ? (
        <DevMeetings slug={slug} meetings={meetings} />
      ) : (
        <DevPrd slug={slug} requirements={requirements} reviews={reviews} meetings={meetings} />
      )}
    </div>
  );
}
