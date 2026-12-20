import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"
import { getEnv } from "@/lib/env"

export interface RateLimiter {
  check(key: string, limit: number, windowMs: number): Promise<boolean>
}

type Window = { count: number; resetAt: number }

export function createInMemoryRateLimiter(now: () => number = Date.now): RateLimiter {
  const windows = new Map<string, Window>()
  let checks = 0

  return {
    async check(key, limit, windowMs) {
      if (!Number.isInteger(limit) || limit < 1 || !Number.isFinite(windowMs) || windowMs < 1) {
        return false
      }

      const currentTime = now()
      const current = windows.get(key)
      if (!current || current.resetAt <= currentTime) {
        windows.set(key, { count: 1, resetAt: currentTime + windowMs })
        checks += 1
        if (checks % 256 === 0) {
          for (const [windowKey, window] of windows) {
            if (window.resetAt <= currentTime) windows.delete(windowKey)
          }
        }
        return true
      }

      if (current.count >= limit) return false
      current.count += 1
      return true
    },
  }
}

export function chooseRateLimitBacking(input: {
  upstashConfigured: boolean
  nodeEnv: string | undefined
  allowInMemory: boolean
}): "upstash" | "memory" {
  if (input.upstashConfigured) return "upstash"
  if (input.nodeEnv === "production" && !input.allowInMemory) {
    throw new Error(
      "rate limiting needs UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in production; set ALLOW_IN_MEMORY_RATE_LIMITS=true only for a single-instance deployment",
    )
  }
  return "memory"
}

let sharedRedis: Redis | undefined
const upstashLimiters = new Map<string, Ratelimit>()
let defaultLimiter: RateLimiter | undefined

export function getRateLimiter(): RateLimiter {
  if (defaultLimiter) return defaultLimiter

  const env = getEnv()
  const backing = chooseRateLimitBacking({
    upstashConfigured: Boolean(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN),
    nodeEnv: process.env.NODE_ENV,
    allowInMemory: env.ALLOW_IN_MEMORY_RATE_LIMITS,
  })
  if (backing === "memory") {
    defaultLimiter = createInMemoryRateLimiter()
    return defaultLimiter
  }

  sharedRedis = Redis.fromEnv()
  defaultLimiter = {
    async check(key, limit, windowMs) {
      if (!Number.isInteger(limit) || limit < 1 || !Number.isFinite(windowMs) || windowMs < 1) {
        return false
      }

      const configKey = `${limit}:${windowMs}`
      let rateLimit = upstashLimiters.get(configKey)
      if (!rateLimit) {
        rateLimit = new Ratelimit({
          redis: sharedRedis!,
          limiter: Ratelimit.slidingWindow(limit, `${windowMs} ms`),
          prefix: "smart-locker:limits",
        })
        upstashLimiters.set(configKey, rateLimit)
      }
      const result = await rateLimit.limit(key)
      return result.success
    },
  }
  return defaultLimiter
}
