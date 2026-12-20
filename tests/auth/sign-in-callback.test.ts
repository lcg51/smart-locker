import { beforeEach, describe, expect, it, vi } from "vitest"
import { resolveSignIn, VERIFY_REQUEST_URL } from "@/lib/auth/sign-in-callback"
import { prisma } from "@/lib/db"
import { resetDb } from "@/tests/helpers/db"

const EMAIL = "ana@example.com"

beforeEach(resetDb)

async function allow(email = EMAIL) {
  await prisma.allowedEmail.create({ data: { email } })
  return prisma.user.create({ data: { email } })
}

describe("resolveSignIn", () => {
  it("allows an invited email and records the request locale", async () => {
    const user = await allow()

    await expect(resolveSignIn(EMAIL, async () => "es")).resolves.toBe(true)

    await expect(prisma.user.findUniqueOrThrow({ where: { id: user.id } }))
      .resolves.toMatchObject({ locale: "es" })
  })

  it("keeps the stored locale when the locale lookup fails", async () => {
    const user = await allow()

    await expect(resolveSignIn(EMAIL, async () => {
      throw new Error("no request context")
    })).resolves.toBe(true)

    await expect(prisma.user.findUniqueOrThrow({ where: { id: user.id } }))
      .resolves.toMatchObject({ locale: "en" })
  })

  it("rejects an email outside the allowlist without touching the locale", async () => {
    const user = await prisma.user.create({ data: { email: "guest@example.com" } })

    await expect(resolveSignIn("guest@example.com", async () => "es"))
      .resolves.toBe("/auth?error=not_invited")

    await expect(prisma.user.findUniqueOrThrow({ where: { id: user.id } }))
      .resolves.toMatchObject({ locale: "en" })
  })

  it("answers a verification request for an uninvited email with the same URL an invited one lands on", async () => {
    await expect(resolveSignIn("guest@example.com", async () => "es", {
      verificationRequest: true,
      limiter: { check: async () => true },
    })).resolves.toBe(VERIFY_REQUEST_URL)
  })

  it("answers a verification request for an invited email by continuing to send", async () => {
    await allow()

    await expect(resolveSignIn(EMAIL, async () => "es", {
      verificationRequest: true,
      limiter: { check: async () => true },
    })).resolves.toBe(true)
  })

  it("answers a verification request with the check-email URL when the rate limiter fails, without looking up the locale", async () => {
    const user = await allow()
    const lookupLocale = vi.fn(async () => "es" as const)

    await expect(resolveSignIn(EMAIL, lookupLocale, {
      verificationRequest: true,
      limiter: {
        check: async () => {
          throw new Error("redis unavailable")
        },
      },
    })).resolves.toBe(VERIFY_REQUEST_URL)

    expect(lookupLocale).not.toHaveBeenCalled()
    await expect(prisma.user.findUniqueOrThrow({ where: { id: user.id } }))
      .resolves.toMatchObject({ locale: "en" })
  })

  it("answers a rate-limited verification request with a URL, without looking up the allowlist or the locale", async () => {
    const user = await allow()
    const lookupLocale = vi.fn(async () => "es" as const)

    await expect(resolveSignIn(EMAIL, lookupLocale, {
      verificationRequest: true,
      ip: "203.0.113.9",
      limiter: { check: async () => false },
    })).resolves.toBe(VERIFY_REQUEST_URL)

    expect(lookupLocale).not.toHaveBeenCalled()
    await expect(prisma.user.findUniqueOrThrow({ where: { id: user.id } }))
      .resolves.toMatchObject({ locale: "en" })
  })

  it("checks the rate limit against the normalized email and the client IP", async () => {
    const check = vi.fn(async () => true)

    await resolveSignIn(" Ana@Example.com ", async () => "en", {
      verificationRequest: true,
      ip: "203.0.113.9",
      limiter: { check },
    })

    expect(check).toHaveBeenCalledWith("auth:email:ana@example.com", 5, 10 * 60_000)
    expect(check).toHaveBeenCalledWith("auth:ip:203.0.113.9", 20, 10 * 60_000)
  })

  it("does not apply the rate limit to a sign-in that is not a verification request", async () => {
    await allow()
    const check = vi.fn(async () => false)

    await expect(resolveSignIn(EMAIL, async () => "es", { ip: "203.0.113.9", limiter: { check } }))
      .resolves.toBe(true)

    expect(check).not.toHaveBeenCalled()
  })

  it("rejects a missing email", async () => {
    await expect(resolveSignIn(null, async () => "es"))
      .resolves.toBe("/auth?error=not_invited")
  })
})
