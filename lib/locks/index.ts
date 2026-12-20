import { getEnv } from "@/lib/env"
import { MockLockProvider } from "@/lib/locks/mock"
import type { LockProvider } from "@/lib/locks/types"

export async function createLockProvider(config: {
  LOCK_PROVIDER: "mock" | "ttlock"
  ALLOW_MOCK_LOCKS_IN_PRODUCTION?: boolean
  NODE_ENV?: string
}): Promise<LockProvider> {
  if (config.LOCK_PROVIDER === "mock") {
    // The mock reports unlocks without touching hardware, so a deployed app
    // must opt in explicitly rather than silently telling residents a door opened.
    if (config.NODE_ENV === "production" && !config.ALLOW_MOCK_LOCKS_IN_PRODUCTION) {
      throw new Error("mock lock provider is not allowed in production; set ALLOW_MOCK_LOCKS_IN_PRODUCTION=true only for the pilot")
    }
    return new MockLockProvider()
  }
  throw new Error("ttlock provider is not configured yet")
}

const globalForLocks = globalThis as unknown as {
  __smartLockerProvider?: Promise<LockProvider>
}

export function getLockProvider(): Promise<LockProvider> {
  // One provider per process, shared across Next.js route and action bundles:
  // provider-side state (notably the mock lock state) must be visible to later
  // requests.
  globalForLocks.__smartLockerProvider ??= createLockProvider({ ...getEnv(), NODE_ENV: process.env.NODE_ENV })
  return globalForLocks.__smartLockerProvider
}
