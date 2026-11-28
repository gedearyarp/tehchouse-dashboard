import Link from "next/link";
import { notFound } from "next/navigation";
import { getWorkspaceBundle } from "@/lib/data";
import { ReviewerBadge, ReviewerProvider } from "@/components/ReviewerProvider";
import { OnboardingTab } from "@/components/client/OnboardingTab";
import { PrdTab } from "@/components/client/PrdTab";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "onboarding", label: "Onboarding" },
  { key: "prd", label: "PRD" },
] as const;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const bundle = await getWorkspaceBundle(slug);
  return { title: bundle ? `${bundle.workspace.client_name} · TEHC HOUSE` : "TEHC HOUSE" };
}

export default async function ClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { slug } = await params;
  const { tab: tabParam } = await searchParams;
  const bundle = await getWorkspaceBundle(slug);
  if (!bundle || bundle.workspace.archived) notFound();
  const { workspace, reviews, questions, documents } = bundle;
  const tab = TABS.some((t) => t.key === tabParam) ? tabParam : "onboarding";
  // Props ke client component ikut terkirim ke browser, jadi buang semua yang internal.
  const requirements = bundle.requirements.map((r) => ({
    ...r,
    tech_notes: "",
    source_meeting_id: null,
    updated_by: "",
  }));
  const signoff = workspace.signoff ? { ...workspace.signoff, snapshot: [] } : null;

  return (
    <ReviewerProvider>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
        <header className="no-print mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-widest text-neutral-500">TEHC HOUSE</p>
            <h1 className="mt-1 text-2xl font-semibold">{workspace.client_name}</h1>
          </div>
          {workspace.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={workspace.logo_url} alt="" className="h-10 w-auto object-contain" />
          )}
        </header>

        <nav className="no-print mb-6 flex items-center justify-between gap-4 border-b border-neutral-200">
          <div className="flex gap-1">
            {TABS.map((t) => (
              <Link
                key={t.key}
                href={`/${slug}?tab=${t.key}`}
                className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
                  tab === t.key ? "border-neutral-900 text-neutral-900" : "border-transparent text-neutral-500 hover:text-neutral-800"
                }`}
              >
                {t.label}
              </Link>
            ))}
          </div>
          <ReviewerBadge />
        </nav>

        {tab === "prd" ? (
          <PrdTab
            slug={slug}
            clientName={workspace.client_name}
            requirements={requirements}
            reviews={reviews}
            signoff={signoff}
          />
        ) : (
          <OnboardingTab slug={slug} onboarding={workspace.onboarding} questions={questions} documents={documents} />
        )}
      </div>
    </ReviewerProvider>
  );
}
