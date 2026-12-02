import { createHash, randomBytes, randomInt } from "node:crypto"
import { checkLoginCodeRateLimit } from "@/lib/auth/rate-limit"
import { prisma } from "@/lib/db"
import type { RateLimiter } from "@/lib/rate-limit"

const CODE_LIFETIME_MS = 10 * 60_000
const EXCHANGE_LIFETIME_MS = 60_000

export type RedeemLoginCodeResult =
  | { ok: true; href: string }
  | { ok: false; reason: "format" | "invalid" | "rate_limited" }

export function generateLoginCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0")
}

function loginCodeIdentifier(email: string): string {
  return `code:${email}`
}

// Matches Auth.js: sha256(value + secret). The email is part of the input so two
// residents with the same six digits cannot collide on the unique token column.
function hashLoginCode(input: { email: string; code: string; secret: string }): string {
  return createHash("sha256")
    .update(`${loginCodeIdentifier(input.email)}:${input.code}${input.secret}`)
    .digest("hex")
}

export async function storeLoginCode(input: {
  email: string
  secret: string
  code?: string
  now?: Date
}): Promise<string> {
  const code = input.code ?? generateLoginCode()
  const now = input.now ?? new Date()
  const identifier = loginCodeIdentifier(input.email)

  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier } }),
    prisma.verificationToken.create({
      data: {
        identifier,
        token: hashLoginCode({ email: input.email, code, secret: input.secret }),
        expires: new Date(now.getTime() + CODE_LIFETIME_MS),
      },
    }),
  ])

  return code
}

export async function consumeLoginCode(input: {
  email: string
  code: string
  secret: string
  now?: Date
}): Promise<boolean> {
  const now = input.now ?? new Date()
  const deleted = await prisma.verificationToken.deleteMany({
    where: {
      identifier: loginCodeIdentifier(input.email),
      token: hashLoginCode({ email: input.email, code: input.code, secret: input.secret }),
      expires: { gt: now },
    },
  })

  return deleted.count === 1
}

export async function createSignInExchange(input: { email: string; secret: string; now?: Date }): Promise<string> {
  const token = randomBytes(32).toString("base64url")
  const now = input.now ?? new Date()

  await prisma.verificationToken.create({
    data: {
      identifier: input.email,
      token: createHash("sha256").update(`${token}${input.secret}`).digest("hex"),
      expires: new Date(now.getTime() + EXCHANGE_LIFETIME_MS),
    },
  })

  return token
}

export async function redeemLoginCode(input: {
  email: string
  code: string
  ip: string
  secret: string
  limiter?: RateLimiter
  now?: Date
}): Promise<RedeemLoginCodeResult> {
  if (!/^\d{6}$/.test(input.code)) return { ok: false, reason: "format" }

  const email = input.email.trim().toLowerCase()
  const allowed = await checkLoginCodeRateLimit({ email, ip: input.ip, limiter: input.limiter })
  if (!allowed) return { ok: false, reason: "rate_limited" }

  const consumed = await consumeLoginCode({ email, code: input.code, secret: input.secret, now: input.now })
  if (!consumed) return { ok: false, reason: "invalid" }

  // Auth.js's own callback verifies this one-minute token, runs the allowlist,
  // and sets the session cookie in the browser that opens it.
  const token = await createSignInExchange({ email, secret: input.secret, now: input.now })
  const href = `/api/auth/callback/resend?${new URLSearchParams({ callbackUrl: "/dashboard", token, email })}`

  return { ok: true, href }
}
