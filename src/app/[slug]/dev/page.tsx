import { notFound } from "next/navigation";
import { getWorkspaceBundle } from "@/lib/data";
import { Shell, PageHeader, DevLink, type NavItem } from "@/components/Shell";
import { DevMeetings, DevOnboarding, DevPrd } from "@/components/dev/DevPanels";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const bundle = await getWorkspaceBundle(slug);
  return { title: bundle ? `[dev] ${bundle.workspace.client_name}` : "TehcHouse" };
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
  const tab = tabParam === "onboarding" || tabParam === "meetings" ? tabParam : "prd";

  const confirmed = requirements.filter((r) => r.status === "confirmed").length;
  const revisi = requirements.filter((r) => r.status === "revisi").length;
  const draft = requirements.length - confirmed - revisi;
  const openQuestions = questions.filter((q) => !q.answer).length;

  const items: NavItem[] = [
    { key: "prd", label: "PRD", href: `/${slug}/dev?tab=prd`, meta: requirements.length ? `${confirmed}/${requirements.length}` : undefined, attention: revisi > 0 },
    { key: "onboarding", label: "Onboarding", href: `/${slug}/dev?tab=onboarding`, meta: questions.length ? `${questions.length - openQuestions}/${questions.length}` : undefined },
    { key: "meetings", label: "Meetings", href: `/${slug}/dev?tab=meetings`, meta: meetings.length ? String(meetings.length) : undefined },
  ];

  const footer = (
    <div className="space-y-3">
      <DevLink href={`/${slug}`} />
      <p className="font-mono text-[11px] break-all text-ink-4">slug: {slug}</p>
    </div>
  );

  return (
    <Shell clientName={workspace.client_name} mode="dev" items={items} active={tab} footer={footer}>
      {tab === "onboarding" ? (
        <>
          <PageHeader label="[ Onboarding ]" title="Client input" description="Questions, company details, and documents from the client." />
          <DevOnboarding slug={slug} onboarding={workspace.onboarding} questions={questions} documents={documents} />
        </>
      ) : tab === "meetings" ? (
        <>
          <PageHeader label="[ Meetings ]" title="Meeting transcripts" description="Source material Claude uses to draft the PRD, questions, and onboarding details." />
          <DevMeetings slug={slug} meetings={meetings} />
        </>
      ) : (
        <>
          <PageHeader
            label="[ PRD ]"
            title="Requirements"
            description={
              requirements.length
                ? `${draft} waiting for client review, ${revisi} with change requests, ${confirmed} confirmed${workspace.signoff ? `. Signed off by ${workspace.signoff.name}.` : "."}`
                : "No requirements yet."
            }
          />
          <DevPrd slug={slug} requirements={requirements} reviews={reviews} meetings={meetings} />
        </>
      )}
    </Shell>
  );
}
