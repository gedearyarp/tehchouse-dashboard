"use client";
/* eslint-disable @next/next/no-img-element */

import { useActionState } from "react";
import { login, type LoginState } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, { error: null });
  return (
    <form action={action} className="w-full max-w-sm border border-line bg-surface/80 p-8 backdrop-blur-sm">
      <img src="/logo.svg" alt="TehcHouse" className="h-[22px] w-auto" />
      <p className="label-mono mt-8">[ Studio ]</p>
      <h1 className="mt-3 font-heading text-2xl font-bold">Team sign in</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-2">Enter the studio password to open the internal dashboard.</p>
      <input type="hidden" name="next" value={next} />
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
          aria-describedby={state.error ? "login-error" : undefined}
        />
      </label>
      {state.error && (
        <p id="login-error" className="mt-3 text-sm text-danger" role="alert">
          {state.error}
        </p>
      )}
      <button className="btn-primary mt-6 w-full" disabled={pending}>
        {pending ? "Checking..." : "Sign in"}
      </button>
      <p className="mt-6 text-xs leading-relaxed text-ink-4">
        Looking for your project? Open the link our team sent you, or email{" "}
        <a href="mailto:team@tehchouse.com" className="underline underline-offset-2 hover:text-ink">
          team@tehchouse.com
        </a>
        .
      </p>
    </form>
  );
}
