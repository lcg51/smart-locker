import { describe, expect, it } from "vitest"
import { clientIpFromHeaders } from "@/lib/http/client-ip"

function headersWith(value: string | null) {
  return (name: string) => (name === "x-forwarded-for" ? value : null)
}

describe("clientIpFromHeaders", () => {
  it("returns a single forwarded entry", () => {
    expect(clientIpFromHeaders(headersWith("203.0.113.9"))).toBe("203.0.113.9")
  })

  it("ignores a client-prepended value and returns the rightmost entry", () => {
    expect(clientIpFromHeaders(headersWith("6.6.6.6, 203.0.113.9"))).toBe("203.0.113.9")
  })

  it("trims whitespace around the entry", () => {
    expect(clientIpFromHeaders(headersWith("  6.6.6.6 ,   203.0.113.9  "))).toBe("203.0.113.9")
  })

  it("ignores empty entries when choosing the rightmost", () => {
    expect(clientIpFromHeaders(headersWith("203.0.113.9, , "))).toBe("203.0.113.9")
  })

  it("returns unknown when the header is missing", () => {
    expect(clientIpFromHeaders(headersWith(null))).toBe("unknown")
  })

  it("returns unknown when the header is blank", () => {
    expect(clientIpFromHeaders(headersWith(""))).toBe("unknown")
    expect(clientIpFromHeaders(headersWith("   "))).toBe("unknown")
    expect(clientIpFromHeaders(headersWith(" , "))).toBe("unknown")
  })
})
