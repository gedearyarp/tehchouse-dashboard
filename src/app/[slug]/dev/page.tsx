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
          <PageHeader label="[ Onboarding ]" title="Info dari klien" description="Pertanyaan, info dasar, dan dokumen yang sudah diisi klien." />
          <DevOnboarding slug={slug} onboarding={workspace.onboarding} questions={questions} documents={documents} />
        </>
      ) : tab === "meetings" ? (
        <>
          <PageHeader label="[ Meetings ]" title="Transkrip meeting" description="Sumber untuk Claude menyusun PRD, pertanyaan, dan info onboarding." />
          <DevMeetings slug={slug} meetings={meetings} />
        </>
      ) : (
        <>
          <PageHeader
            label="[ PRD ]"
            title="Requirements"
            description={
              requirements.length
                ? `${draft} menunggu review klien, ${revisi} perlu direvisi, ${confirmed} confirmed${workspace.signoff ? `. Sign-off oleh ${workspace.signoff.name}.` : "."}`
                : "Belum ada requirement."
            }
          />
          <DevPrd slug={slug} requirements={requirements} reviews={reviews} meetings={meetings} />
        </>
      )}
    </Shell>
  );
}
