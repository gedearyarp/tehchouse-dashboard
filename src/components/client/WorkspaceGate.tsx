"use client";
/* eslint-disable @next/next/no-img-element */

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { unlockWorkspace, type UnlockState } from "@/app/[slug]/gate-actions";

export function WorkspaceGate({ slug, clientName, open }: { slug: string; clientName: string; open: boolean }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<UnlockState, FormData>(unlockWorkspace, { error: null });

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state.ok, router]);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm border border-line bg-surface/80 p-8 backdrop-blur-sm">
        <img src="/logo.svg" alt="TehcHouse" className="h-[22px] w-auto" />
        <p className="label-mono mt-8">[ Client workspace ]</p>
        <h1 className="mt-3 font-heading text-2xl font-bold leading-snug">{clientName}</h1>
        {open ? (
          <form action={action}>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">Enter the password our team sent you to open your project workspace.</p>
            <input type="hidden" name="slug" value={slug} />
            <label className="mt-6 block">
              <span className="text-sm font-medium text-ink-2">Password</span>
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                autoFocus
                required
                className="input mt-1.5"
                aria-invalid={!!state.error}
                aria-describedby={state.error ? "gate-error" : undefined}
              />
            </label>
            {state.error && (
              <p id="gate-error" className="mt-3 text-sm text-danger" role="alert">
                {state.error}
              </p>
            )}
            <button className="btn-primary mt-6 w-full" disabled={pending || state.ok}>
              {pending || state.ok ? "Opening..." : "Open workspace"}
            </button>
          </form>
        ) : (
          <p className="mt-3 text-sm leading-relaxed text-ink-2">
            This workspace isn&apos;t open yet. We&apos;ll send you the password once it&apos;s ready.
          </p>
        )}
        <p className="mt-6 text-xs leading-relaxed text-ink-4">
          Need help? Email{" "}
          <a href="mailto:team@tehchouse.com" className="underline underline-offset-2 hover:text-ink">
            team@tehchouse.com
          </a>
          .
        </p>
      </div>
    </main>
  );
}
