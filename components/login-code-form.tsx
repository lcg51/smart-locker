"use client"

import { useActionState, useEffect } from "react"
import { verifyLoginCode } from "@/app/auth/actions"
import { useI18n } from "@/components/i18n-provider"
import { initialLoginCodeState } from "@/lib/auth/login-code-state"

const inputClassName =
  "flex min-h-12 w-full rounded-md border bg-background px-3 py-2 text-base outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"

export function LoginCodeForm() {
  const { dictionary } = useI18n()
  const [state, formAction, isPending] = useActionState(verifyLoginCode, initialLoginCodeState)
  const isBusy = isPending || state.href !== null

  useEffect(() => {
    if (state.href) window.location.assign(state.href)
  }, [state.href])

  return (
    <form action={formAction} className="space-y-5">
      <h2 className="text-lg font-semibold">{dictionary.auth.codeHeading}</h2>
      <div className="space-y-2">
        <label className="text-sm font-medium" htmlFor="code-email">
          {dictionary.auth.emailLabel}
        </label>
        <input
          autoComplete="email"
          className={inputClassName}
          id="code-email"
          name="email"
          placeholder="you@example.com"
          required
          type="email"
        />
      </div>
      <div className="space-y-2">
        <label className="text-sm font-medium" htmlFor="code">
          {dictionary.auth.codeLabel}
        </label>
        <input
          autoComplete="one-time-code"
          className={inputClassName}
          aria-describedby="code-hint"
          id="code"
          inputMode="numeric"
          name="code"
          required
          type="text"
        />
        <p className="text-sm text-muted-foreground" id="code-hint">
          {dictionary.auth.codeHint}
        </p>
      </div>
      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      <button
        aria-busy={isBusy}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-md bg-primary px-4 font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60"
        disabled={isBusy}
        type="submit"
      >
        {isBusy ? dictionary.auth.codeSubmitting : dictionary.auth.codeSubmit}
      </button>
    </form>
  )
}
