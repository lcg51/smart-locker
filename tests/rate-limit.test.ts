import { describe, expect, it } from "vitest"
import { chooseRateLimitBacking, createInMemoryRateLimiter } from "@/lib/rate-limit"

describe("chooseRateLimitBacking", () => {
  it("throws in production without Upstash", () => {
    expect(() =>
      chooseRateLimitBacking({ upstashConfigured: false, nodeEnv: "production", allowInMemory: false }),
    ).toThrow(
      "rate limiting needs UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in production; set ALLOW_IN_MEMORY_RATE_LIMITS=true only for a single-instance deployment",
    )
  })

  it("returns memory in production without Upstash when the flag is set", () => {
    expect(
      chooseRateLimitBacking({ upstashConfigured: false, nodeEnv: "production", allowInMemory: true }),
    ).toBe("memory")
  })

  it("returns upstash in production when Upstash is configured", () => {
    expect(chooseRateLimitBacking({ upstashConfigured: true, nodeEnv: "production", allowInMemory: false })).toBe(
      "upstash",
    )
  })

  it("returns memory outside production without Upstash", () => {
    expect(chooseRateLimitBacking({ upstashConfigured: false, nodeEnv: "development", allowInMemory: false })).toBe(
      "memory",
    )
  })
})

describe("createInMemoryRateLimiter", () => {
  it("allows the limit and rejects the next call in the window", async () => {
    const limiter = createInMemoryRateLimiter(() => 1_000)

    for (let i = 0; i < 10; i += 1) {
      await expect(limiter.check("ip:1", 10, 60_000)).resolves.toBe(true)
    }
    await expect(limiter.check("ip:1", 10, 60_000)).resolves.toBe(false)
  })

  it("starts fresh after the window", async () => {
    let now = 1_000
    const limiter = createInMemoryRateLimiter(() => now)

    await limiter.check("ip:1", 1, 60_000)
    now = 62_000
    await expect(limiter.check("ip:1", 1, 60_000)).resolves.toBe(true)
  })
})
