"use client";

import { useState, useTransition } from "react";
import { Check, PenLine } from "lucide-react";
import { STATUS_CLASS, STATUS_LABEL } from "@/lib/constants";
import type { Requirement, Review, Signoff } from "@/lib/types";
import { reviewRequirement, signOff } from "@/app/[slug]/actions";
import { useReviewer } from "@/components/ReviewerProvider";
import { formatDate, groupByModule, moduleAnchor } from "./format";

export function PrdTab({
  slug,
  clientName,
  requirements,
  reviews,
  signoff,
}: {
  slug: string;
  clientName: string;
  requirements: Requirement[];
  reviews: Review[];
  signoff: Signoff | null;
}) {
  const count = (s: Requirement["status"]) => requirements.filter((r) => r.status === s).length;
  const latestReview = new Map<string, Review>();
  for (const rv of reviews) if (!latestReview.has(rv.requirement_id)) latestReview.set(rv.requirement_id, rv);
  const isChanged = (r: Requirement) => !!signoff && new Date(r.updated_at) > new Date(signoff.at);
  const changedAfterSignoff = requirements.filter(isChanged).length;
  const groups = groupByModule(requirements);

  if (requirements.length === 0) {
    return (
      <div className="panel">
        <p className="font-heading text-lg font-semibold">Requirement sedang disusun</p>
        <p className="mt-2 text-sm leading-relaxed text-ink-2">
          Tim kami sedang menyusun requirement dari hasil meeting. Sambil menunggu, kamu bisa melengkapi tab Onboarding.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="print-only mb-8">
        <p style={{ fontSize: 11, letterSpacing: "0.1em" }}>TEHCHOUSE / PRODUCT REQUIREMENTS</p>
        <h1 style={{ fontSize: 26, fontWeight: 700, marginTop: 6 }}>{clientName}</h1>
        <p style={{ fontSize: 12, marginTop: 4 }}>
          Dicetak {formatDate(new Date().toISOString())}
          {signoff ? ` / Sign-off oleh ${signoff.name}${signoff.title ? ` (${signoff.title})` : ""}, ${formatDate(signoff.at)}` : ""}
        </p>
      </div>

      <div className="no-print mb-10 grid grid-cols-3 border border-line bg-surface/80">
        <Stat label="Perlu review" value={count("draft")} tone={count("draft") ? "text-ink" : "text-ink-4"} />
        <Stat label="Revisi" value={count("revisi")} tone={count("revisi") ? "text-orange" : "text-ink-4"} border />
        <Stat label="Confirmed" value={count("confirmed")} tone={count("confirmed") ? "text-blue" : "text-ink-4"} border />
      </div>

      {groups.length > 1 && (
        <nav className="no-print mb-10 flex flex-wrap gap-2" aria-label="Lompat ke modul">
          {groups.map(([module, items]) => (
            <a
              key={module}
              href={`#${moduleAnchor(module)}`}
              className="border border-line px-3 py-1.5 text-xs text-ink-2 transition-colors hover:border-ink-4 hover:text-ink"
            >
              {module} <span className="ml-1 font-mono text-ink-4">{items.length}</span>
            </a>
          ))}
        </nav>
      )}

      <div className="space-y-12">
        {groups.map(([module, items]) => (
          <section key={module} id={moduleAnchor(module)} className="scroll-mt-20">
            <h2 className="mb-4 flex items-baseline gap-3 font-heading text-xl font-semibold">
              <span className="font-mono text-sm font-normal text-orange">{"//"}</span>
              {module}
            </h2>
            <div className="divide-y divide-line border border-line bg-surface/80">
              {items.map((r) => (
                <RequirementRow key={r.id} slug={slug} req={r} review={latestReview.get(r.id)} changed={isChanged(r)} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <SignoffPanel
        slug={slug}
        signoff={signoff}
        total={requirements.length}
        confirmed={count("confirmed")}
        changedAfterSignoff={changedAfterSignoff}
      />
    </div>
  );
}

function Stat({ label, value, tone, border }: { label: string; value: number; tone: string; border?: boolean }) {
  return (
    <div className={`px-4 py-4 sm:px-6 sm:py-5 ${border ? "border-l border-line" : ""}`}>
      <p className={`font-heading text-2xl font-bold sm:text-3xl ${tone}`}>{value}</p>
      <p className="mt-1 text-xs text-ink-3">{label}</p>
    </div>
  );
}

function RequirementRow({
  slug,
  req,
  review,
  changed,
}: {
  slug: string;
  req: Requirement;
  review?: Review;
  changed: boolean;
}) {
  const { ensureReviewer } = useReviewer();
  const [revising, setRevising] = useState(false);
  const [comment, setComment] = useState("");
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const act = async (action: "setuju" | "revisi") => {
    const r = await ensureReviewer();
    if (!r) return;
    start(async () => {
      const res = await reviewRequirement(slug, req.id, action, r, action === "revisi" ? comment : undefined);
      if (res.ok) {
        setRevising(false);
        setComment("");
        setErr(null);
      } else setErr(res.error);
    });
  };

  return (
    <article className="panel border-0 bg-transparent backdrop-blur-none">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h3 className="min-w-0 flex-1 text-[16px] leading-snug font-semibold text-ink">{req.title}</h3>
        <div className="flex shrink-0 items-center gap-1.5">
          {changed && <span className="tag border-line-strong text-ink-2">Diubah</span>}
          <span className={`tag ${STATUS_CLASS[req.status]}`}>{STATUS_LABEL[req.status]}</span>
        </div>
      </div>
      {req.description && <p className="mt-2 max-w-[68ch] text-[15px] leading-relaxed whitespace-pre-wrap text-ink-2">{req.description}</p>}

      {review && (
        <div className={`mt-4 text-xs ${review.action === "revisi" ? "border-l-2 border-orange pl-3" : ""}`}>
          {review.action === "revisi" && review.comment && <p className="mb-1 text-sm whitespace-pre-wrap text-ink">{review.comment}</p>}
          <p className="text-ink-4">
            {review.action === "setuju" ? "Disetujui" : "Minta revisi"} oleh {review.reviewer_name}
            {review.reviewer_title ? ` (${review.reviewer_title})` : ""}, {formatDate(review.created_at)}
          </p>
        </div>
      )}

      <div className="no-print">
        {revising ? (
          <div className="mt-4 space-y-3">
            <textarea
              rows={3}
              autoFocus
              className="input resize-y"
              placeholder="Apa yang perlu diubah? Tulis sejelas mungkin."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" disabled={pending || !comment.trim()} onClick={() => act("revisi")}>
                {pending ? "Mengirim..." : "Kirim revisi"}
              </button>
              <button className="btn-ghost" onClick={() => setRevising(false)}>
                Batal
              </button>
            </div>
          </div>
        ) : (
          req.status === "draft" && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn-primary" disabled={pending} onClick={() => act("setuju")}>
                <Check size={15} /> {pending ? "Menyimpan..." : "Setuju"}
              </button>
              <button className="btn-secondary" disabled={pending} onClick={() => setRevising(true)}>
                <PenLine size={15} /> Minta revisi
              </button>
            </div>
          )
        )}
        {req.status === "revisi" && !revising && (
          <p className="mt-3 text-xs text-ink-3">Tim kami sedang memperbarui item ini. Kamu akan diminta review lagi.</p>
        )}
        {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      </div>
    </article>
  );
}

function SignoffPanel({
  slug,
  signoff,
  total,
  confirmed,
  changedAfterSignoff,
}: {
  slug: string;
  signoff: Signoff | null;
  total: number;
  confirmed: number;
  changedAfterSignoff: number;
}) {
  const { ensureReviewer } = useReviewer();
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const ready = confirmed === total;
  const needsResign = !!signoff && changedAfterSignoff > 0;
  const done = !!signoff && !needsResign;

  const submit = async () => {
    const r = await ensureReviewer();
    if (!r) return;
    start(async () => {
      const res = await signOff(slug, r);
      if (res.ok) {
        setConfirming(false);
        setErr(null);
      } else setErr(res.error);
    });
  };

  return (
    <section className={`mt-14 border p-6 sm:p-8 ${done ? "border-blue/40 bg-blue/5" : "border-line bg-surface/80"}`}>
      <p className="label-mono">[ Sign-off ]</p>
      {done ? (
        <>
          <h2 className="mt-3 font-heading text-2xl font-bold">PRD sudah di-sign-off</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">
            Oleh {signoff.name}
            {signoff.title ? ` (${signoff.title})` : ""} pada {formatDate(signoff.at)}. Versi ini jadi acuan scope pengerjaan.
          </p>
        </>
      ) : (
        <div className="no-print">
          <h2 className="mt-3 font-heading text-2xl font-bold">{needsResign ? "Perlu sign-off ulang" : "Setujui seluruh PRD"}</h2>
          <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-ink-2">
            {needsResign
              ? `${changedAfterSignoff} item berubah setelah sign-off terakhir. Review item yang ditandai "Diubah", lalu sign-off ulang.`
              : ready
                ? "Semua item sudah Confirmed. Sign-off mengunci versi ini sebagai acuan scope pengerjaan."
                : `Sign-off bisa dilakukan setelah semua item Confirmed. Sekarang ${confirmed} dari ${total}.`}
          </p>
          <div className="mt-5 h-[3px] w-full bg-line" aria-hidden="true">
            <div className="h-full bg-blue transition-[width] duration-300" style={{ width: `${(confirmed / total) * 100}%` }} />
          </div>
          {confirming ? (
            <div className="mt-6 border border-line-strong p-4">
              <p className="text-sm text-ink">Yakin sign-off? Perubahan setelah ini perlu persetujuan ulang.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn-primary" disabled={pending} onClick={submit}>
                  {pending ? "Menyimpan..." : "Ya, sign-off sekarang"}
                </button>
                <button className="btn-ghost" onClick={() => setConfirming(false)}>
                  Batal
                </button>
              </div>
            </div>
          ) : (
            <button className="btn-primary mt-6" disabled={!ready} onClick={() => setConfirming(true)}>
              {needsResign ? "Sign-off ulang" : "Sign-off PRD"}
            </button>
          )}
          {err && <p className="mt-3 text-sm text-danger">{err}</p>}
        </div>
      )}
    </section>
  );
}
