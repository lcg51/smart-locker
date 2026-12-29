import { isEmailAllowed } from "@/lib/auth/allowlist"
import { checkMagicLinkRateLimit } from "@/lib/auth/rate-limit"
import { prisma } from "@/lib/db"
import type { Locale } from "@/lib/i18n/config"
import type { RateLimiter } from "@/lib/rate-limit"

type LocaleLookup = () => Promise<Locale>

// The exact URL Auth.js lands an invited request on. Uninvited requests must
// land on it too: the query string is visible in the address bar.
export const VERIFY_REQUEST_URL = "/auth/check-email?provider=resend&type=email"

/**
 * Decide a magic-link sign-in and keep `User.locale` aligned with the language
 * the resident actually sees. The locale sync is best-effort: a failed request
 * context or database write must never block an invited resident.
 */
export async function resolveSignIn(
  email: string | null | undefined,
  lookupLocale: LocaleLookup,
  options: { verificationRequest?: boolean; ip?: string; limiter?: RateLimiter } = {},
): Promise<true | string> {
  const decision = await decideSignIn(email, lookupLocale, options)

  // Auth.js sends nothing when this returns a URL. Answering every refusal with
  // the check-email page keeps the response the same for invited and uninvited
  // addresses, so the redirect does not reveal the invite list.
  if (options.verificationRequest && decision !== true) return VERIFY_REQUEST_URL
  return decision
}

async function decideSignIn(
  email: string | null | undefined,
  lookupLocale: LocaleLookup,
  options: { verificationRequest?: boolean; ip?: string; limiter?: RateLimiter },
): Promise<true | string> {
  // Return a URL instead of `false`: Auth.js turns `false` into an
  // AccessDenied error, which can surface as a 500 page.
  if (!email) return "/auth?error=not_invited"

  // Counted before any lookup or send, so the direct Auth.js POST and the
  // server action share one limit.
  if (options.verificationRequest) {
    try {
      const allowed = await checkMagicLinkRateLimit({
        email,
        ip: options.ip ?? "unknown",
        limiter: options.limiter,
      })
      if (!allowed) return "/auth?error=rate_limited"
    } catch {
      return "/auth?error=unavailable"
    }
  }

  try {
    if (!(await isEmailAllowed(email))) return "/auth?error=not_invited"
  } catch {
    return "/auth?error=unavailable"
  }

  try {
    const locale = await lookupLocale()
    await prisma.user.updateMany({ where: { email }, data: { locale } })
  } catch {
    // Locale sync is best-effort; sign-in still succeeds.
  }

  return true
}
