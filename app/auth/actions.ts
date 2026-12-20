"use server"

import { headers } from "next/headers"
import { redirect, unstable_rethrow } from "next/navigation"
import { z } from "zod"
import { signIn } from "@/auth"
import { redeemLoginCode } from "@/lib/auth/login-code"
import type { LoginCodeState } from "@/lib/auth/login-code-state"
import type { RequestMagicLinkState } from "@/lib/auth/magic-link-state"
import { checkMagicLinkRateLimit } from "@/lib/auth/rate-limit"
import { getEnv } from "@/lib/env"
import { clientIpFromHeaders } from "@/lib/http/client-ip"
import { getDictionary, getLocale } from "@/lib/i18n/server"

const emailSchema = z.string().trim().email()

export async function requestMagicLink(
  _previous: RequestMagicLinkState,
  formData: FormData,
): Promise<RequestMagicLinkState> {
  const dictionary = getDictionary(await getLocale())
  const parsed = emailSchema.safeParse(formData.get("email"))
  if (!parsed.success) return { error: dictionary.auth.notice.email, at: Date.now() }

  const email = parsed.data
  const requestHeaders = await headers()
  const ip = clientIpFromHeaders((name) => requestHeaders.get(name))

  if (!(await checkMagicLinkRateLimit({ email, ip }))) {
    // Same destination as a successful request, so the limit cannot be used to
    // probe which addresses are invited.
    redirect("/auth/check-email")
  }

  try {
    await signIn("resend", { email, redirectTo: "/dashboard" })
  } catch (error) {
    // `signIn` redirects on success; rethrow Next's redirect instead of
    // reporting it as a delivery failure.
    unstable_rethrow(error)
    return { error: dictionary.auth.notice.send, at: Date.now() }
  }

  return { error: null, at: Date.now() }
}

export async function signInWithGoogle(): Promise<void> {
  await signIn("google", { redirectTo: "/dashboard" })
}

export async function verifyLoginCode(
  _previous: LoginCodeState,
  formData: FormData,
): Promise<LoginCodeState> {
  const dictionary = getDictionary(await getLocale())
  const email = emailSchema.safeParse(formData.get("email"))
  if (!email.success) return { error: dictionary.auth.notice.email, at: Date.now(), href: null }

  const requestHeaders = await headers()
  const ip = clientIpFromHeaders((name) => requestHeaders.get(name))
  let result: Awaited<ReturnType<typeof redeemLoginCode>>
  try {
    result = await redeemLoginCode({
      email: email.data,
      code: String(formData.get("code") ?? "").trim(),
      ip,
      secret: getEnv().AUTH_SECRET,
    })
  } catch {
    return { error: dictionary.auth.notice.unavailable, at: Date.now(), href: null }
  }

  if (result.ok) return { error: null, at: Date.now(), href: result.href }

  const messages = {
    format: dictionary.auth.notice.codeFormat,
    invalid: dictionary.auth.notice.code,
    rate_limited: dictionary.auth.notice.codeLimited,
  }
  return { error: messages[result.reason], at: Date.now(), href: null }
}
