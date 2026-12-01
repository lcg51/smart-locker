import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it } from "vitest"
import {
  createSignInExchange,
  generateLoginCode,
  redeemLoginCode,
  storeLoginCode,
  consumeLoginCode,
} from "@/lib/auth/login-code"
import { prisma } from "@/lib/db"
import { createInMemoryRateLimiter } from "@/lib/rate-limit"
import { resetDb } from "@/tests/helpers/db"

const SECRET = "test-secret-that-is-long-enough-0123456789"
const EMAIL = "ana@example.com"
const START = new Date("2026-11-14T10:00:00.000Z")
const TEN_MINUTES = 10 * 60_000

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex")
}

beforeEach(async () => {
  await resetDb()
})

describe("generateLoginCode", () => {
  it("returns six digits, keeping leading zeros", () => {
    for (let i = 0; i < 200; i += 1) {
      expect(generateLoginCode()).toMatch(/^\d{6}$/)
    }
  })
})

describe("storeLoginCode", () => {
  it("stores only a hash of the code under a separate identifier", async () => {
    await storeLoginCode({ email: EMAIL, secret: SECRET, code: "123456", now: START })

    const rows = await prisma.verificationToken.findMany({ where: { identifier: `code:${EMAIL}` } })
    expect(rows).toHaveLength(1)
    expect(rows[0]?.token).toBe(sha256(`code:${EMAIL}:123456${SECRET}`))
    expect(rows[0]?.token).not.toContain("123456")
    expect(rows[0]?.expires.getTime()).toBe(START.getTime() + TEN_MINUTES)
  })

  it("replaces the previous code for the same email", async () => {
    await storeLoginCode({ email: EMAIL, secret: SECRET, code: "111111", now: START })
    await storeLoginCode({ email: EMAIL, secret: SECRET, code: "222222", now: START })

    const rows = await prisma.verificationToken.findMany({ where: { identifier: `code:${EMAIL}` } })
    expect(rows).toHaveLength(1)
    expect(rows[0]?.token).toBe(sha256(`code:${EMAIL}:222222${SECRET}`))
  })
})

describe("consumeLoginCode", () => {
  it("accepts a code once", async () => {
    await storeLoginCode({ email: EMAIL, secret: SECRET, code: "123456", now: START })

    await expect(consumeLoginCode({ email: EMAIL, code: "123456", secret: SECRET, now: START })).resolves.toBe(true)
    await expect(consumeLoginCode({ email: EMAIL, code: "123456", secret: SECRET, now: START })).resolves.toBe(false)
  })

  it("rejects a wrong code without consuming the right one", async () => {
    await storeLoginCode({ email: EMAIL, secret: SECRET, code: "123456", now: START })

    await expect(consumeLoginCode({ email: EMAIL, code: "654321", secret: SECRET, now: START })).resolves.toBe(false)
    await expect(consumeLoginCode({ email: EMAIL, code: "123456", secret: SECRET, now: START })).resolves.toBe(true)
  })

  it("rejects a code after ten minutes", async () => {
    await storeLoginCode({ email: EMAIL, secret: SECRET, code: "123456", now: START })
    const later = new Date(START.getTime() + TEN_MINUTES + 1)

    await expect(consumeLoginCode({ email: EMAIL, code: "123456", secret: SECRET, now: later })).resolves.toBe(false)
  })

  it("rejects a code issued for a different email", async () => {
    await storeLoginCode({ email: EMAIL, secret: SECRET, code: "123456", now: START })

    await expect(consumeLoginCode({ email: "beto@example.com", code: "123456", secret: SECRET, now: START })).resolves.toBe(false)
  })
})

describe("createSignInExchange", () => {
  it("stores a one-minute link token that Auth.js can verify", async () => {
    const token = await createSignInExchange({ email: EMAIL, secret: SECRET, now: START })

    const rows = await prisma.verificationToken.findMany({ where: { identifier: EMAIL } })
    expect(rows).toHaveLength(1)
    expect(rows[0]?.token).toBe(sha256(`${token}${SECRET}`))
    expect(rows[0]?.expires.getTime()).toBe(START.getTime() + 60_000)
  })
})

describe("redeemLoginCode", () => {
  it("returns the Auth.js callback URL for a valid code and consumes the code", async () => {
    await storeLoginCode({ email: EMAIL, secret: SECRET, code: "123456", now: START })
    const limiter = createInMemoryRateLimiter(() => START.getTime())

    const result = await redeemLoginCode({
      email: " Ana@Example.com ",
      code: "123456",
      ip: "203.0.113.1",
      secret: SECRET,
      limiter,
      now: START,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    const url = new URL(result.href, "https://app.example")
    expect(url.pathname).toBe("/api/auth/callback/resend")
    expect(url.searchParams.get("callbackUrl")).toBe("/dashboard")
    expect(url.searchParams.get("email")).toBe(EMAIL)

    const token = url.searchParams.get("token")
    expect(token).toBeTruthy()
    const rows = await prisma.verificationToken.findMany({ where: { identifier: EMAIL } })
    expect(rows.map((row) => row.token)).toContain(sha256(`${token}${SECRET}`))

    await expect(prisma.verificationToken.count({ where: { identifier: `code:${EMAIL}` } })).resolves.toBe(0)
  })

  it("reports an invalid code without issuing a link", async () => {
    await storeLoginCode({ email: EMAIL, secret: SECRET, code: "123456", now: START })
    const limiter = createInMemoryRateLimiter(() => START.getTime())

    const result = await redeemLoginCode({ email: EMAIL, code: "000000", ip: "203.0.113.1", secret: SECRET, limiter, now: START })

    expect(result).toEqual({ ok: false, reason: "invalid" })
    await expect(prisma.verificationToken.count({ where: { identifier: EMAIL } })).resolves.toBe(0)
  })

  it("rejects a malformed code before checking the database", async () => {
    const limiter = createInMemoryRateLimiter(() => START.getTime())

    const result = await redeemLoginCode({ email: EMAIL, code: "12345", ip: "203.0.113.1", secret: SECRET, limiter, now: START })

    expect(result).toEqual({ ok: false, reason: "format" })
  })

  it("stops guessing after five attempts per email, even with the right code", async () => {
    await storeLoginCode({ email: EMAIL, secret: SECRET, code: "123456", now: START })
    const limiter = createInMemoryRateLimiter(() => START.getTime())

    for (let i = 0; i < 5; i += 1) {
      await redeemLoginCode({ email: EMAIL, code: "000000", ip: "203.0.113.1", secret: SECRET, limiter, now: START })
    }

    const result = await redeemLoginCode({ email: EMAIL, code: "123456", ip: "203.0.113.1", secret: SECRET, limiter, now: START })
    expect(result).toEqual({ ok: false, reason: "rate_limited" })
  })
})
