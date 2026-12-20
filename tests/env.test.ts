import { describe, expect, it } from "vitest"
import { parseEnv } from "@/lib/env"

const valid = {
  DATABASE_URL: "postgresql://smart:smart@localhost:5432/smart_locker",
  AUTH_SECRET: "a".repeat(32),
  APP_URL: "http://localhost:3000",
  EMAIL_FROM: "no-reply@example.com",
  RESEND_API_KEY: "re_test",
  PRIVACY_CONTACT_EMAIL: "privacy@example.com",
}

describe("parseEnv", () => {
  it("defaults the lock provider to mock", () => {
    expect(parseEnv(valid).LOCK_PROVIDER).toBe("mock")
  })

  it("keeps the mock-in-production acknowledgment off unless set to true", () => {
    expect(parseEnv(valid).ALLOW_MOCK_LOCKS_IN_PRODUCTION).toBe(false)
    expect(parseEnv({ ...valid, ALLOW_MOCK_LOCKS_IN_PRODUCTION: "true" }).ALLOW_MOCK_LOCKS_IN_PRODUCTION).toBe(true)
  })

  it("defaults in-memory rate limits to disabled", () => {
    expect(parseEnv(valid).ALLOW_IN_MEMORY_RATE_LIMITS).toBe(false)
    expect(parseEnv({ ...valid, ALLOW_IN_MEMORY_RATE_LIMITS: "true" }).ALLOW_IN_MEMORY_RATE_LIMITS).toBe(true)
  })

  it("rejects a short auth secret", () => {
    expect(() => parseEnv({ ...valid, AUTH_SECRET: "short" })).toThrow()
  })

  it("rejects a missing database url", () => {
    const { DATABASE_URL: _DATABASE_URL, ...rest } = valid
    expect(() => parseEnv(rest)).toThrow()
  })

  it("requires a privacy contact email", () => {
    const { PRIVACY_CONTACT_EMAIL: _PRIVACY_CONTACT_EMAIL, ...rest } = valid
    expect(() => parseEnv(rest)).toThrow()
  })

  it("accepts Google credentials and leaves them optional", () => {
    expect(parseEnv(valid).AUTH_GOOGLE_ID).toBeUndefined()
    expect(parseEnv({ ...valid, AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "secret" }))
      .toMatchObject({ AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "secret" })
  })

  it("treats a blank Google variable as unset instead of failing startup", () => {
    expect(() => parseEnv({ ...valid, AUTH_GOOGLE_SECRET: "" })).not.toThrow()
    expect(parseEnv({ ...valid, AUTH_GOOGLE_SECRET: "" }).AUTH_GOOGLE_SECRET).toBeUndefined()
    expect(parseEnv({ ...valid, AUTH_GOOGLE_ID: "", AUTH_GOOGLE_SECRET: "" }).AUTH_GOOGLE_ID).toBeUndefined()
  })
})
