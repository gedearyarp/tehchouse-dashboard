import { notFound } from "next/navigation";
import { getWorkspaceBundle } from "@/lib/data";
import { ONBOARDING_FIELDS } from "@/lib/constants";
import { ReviewerBadge, ReviewerProvider } from "@/components/ReviewerProvider";
import { Shell, PageHeader, type NavItem } from "@/components/Shell";
import { OnboardingTab } from "@/components/client/OnboardingTab";
import { PrdTab } from "@/components/client/PrdTab";
import { PrintButton } from "@/components/client/PrintButton";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const bundle = await getWorkspaceBundle(slug);
  return { title: bundle ? `${bundle.workspace.client_name} / TehcHouse` : "TehcHouse" };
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

  // Props ke client component ikut terkirim ke browser, jadi buang semua yang internal.
  const requirements = bundle.requirements.map((r) => ({
    ...r,
    tech_notes: "",
    source_meeting_id: null,
    updated_by: "",
  }));
  const signoff = workspace.signoff ? { ...workspace.signoff, snapshot: [] } : null;

  const openQuestions = questions.filter((q) => !q.answer).length;
  const filled = ONBOARDING_FIELDS.filter((f) => workspace.onboarding[f.key]?.trim()).length;
  const toReview = requirements.filter((r) => r.status === "draft").length;
  const confirmed = requirements.filter((r) => r.status === "confirmed").length;

  const tab = tabParam === "prd" || tabParam === "onboarding" ? tabParam : toReview > 0 && openQuestions === 0 ? "prd" : "onboarding";

  const items: NavItem[] = [
    {
      key: "onboarding",
      label: "Onboarding",
      href: `/${slug}?tab=onboarding`,
      meta: questions.length ? `${questions.length - openQuestions}/${questions.length}` : undefined,
      attention: openQuestions > 0,
    },
    {
      key: "prd",
      label: "PRD",
      href: `/${slug}?tab=prd`,
      meta: requirements.length ? `${confirmed}/${requirements.length}` : undefined,
      attention: toReview > 0,
    },
  ];

  return (
    <ReviewerProvider>
      <Shell clientName={workspace.client_name} mode="client" items={items} active={tab} footer={<ReviewerBadge />}>
        {tab === "prd" ? (
          <>
            <PageHeader
              label="[ 02 PRD ]"
              title="Product requirements"
              description={
                toReview > 0
                  ? `Ada ${toReview} item yang menunggu review kamu. Klik Setuju kalau sudah sesuai, atau Minta revisi kalau ada yang perlu diubah.`
                  : "Semua yang akan kami bangun, dikelompokkan per modul."
              }
              actions={requirements.length > 0 ? <PrintButton /> : undefined}
            />
            <PrdTab slug={slug} clientName={workspace.client_name} requirements={requirements} reviews={reviews} signoff={signoff} />
          </>
        ) : (
          <>
            <PageHeader
              label="[ 01 Onboarding ]"
              title="Kenalan dulu"
              description={
                openQuestions > 0
                  ? `Ada ${openQuestions} pertanyaan dari tim kami. Jawabanmu membantu kami menyusun PRD yang tepat.`
                  : filled < ONBOARDING_FIELDS.length
                    ? "Lengkapi info perusahaan dan upload dokumen yang relevan."
                    : "Info onboarding sudah lengkap. Kamu bisa lanjut review PRD."
              }
            />
            <OnboardingTab slug={slug} onboarding={workspace.onboarding} questions={questions} documents={documents} />
          </>
        )}
      </Shell>
    </ReviewerProvider>
  );
}
