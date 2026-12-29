import { describe, expect, it } from "vitest"
import { isAuthorizedCronRequest } from "@/lib/cron/auth"

const SECRET = "a-secret-at-least-16"

describe("isAuthorizedCronRequest", () => {
  it("accepts the exact bearer token", () => {
    expect(isAuthorizedCronRequest(`Bearer ${SECRET}`, SECRET)).toBe(true)
  })

  it("rejects a missing authorization header", () => {
    expect(isAuthorizedCronRequest(null, SECRET)).toBe(false)
  })

  it("rejects the secret without the Bearer scheme", () => {
    expect(isAuthorizedCronRequest(SECRET, SECRET)).toBe(false)
  })

  it("rejects a token that only shares a prefix or suffix with the secret", () => {
    expect(isAuthorizedCronRequest(`Bearer ${SECRET}x`, SECRET)).toBe(false)
    expect(isAuthorizedCronRequest(`Bearer ${SECRET.slice(0, -1)}`, SECRET)).toBe(false)
  })

  it("rejects a token of a different length without throwing", () => {
    expect(isAuthorizedCronRequest("Bearer short", SECRET)).toBe(false)
  })
})
