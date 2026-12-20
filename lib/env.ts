import { z } from "zod"

// A blank value (e.g. `AUTH_GOOGLE_SECRET=` in Vercel) means "not set".
const optionalNonEmpty = z.preprocess((value) => (value === "" ? undefined : value), z.string().min(1).optional())

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  AUTH_SECRET: z.string().min(32),
  AUTH_URL: z.string().url().optional(),
  APP_URL: z.string().url(),
  EMAIL_FROM: z.string().email(),
  RESEND_API_KEY: z.string().min(1),
  PRIVACY_CONTACT_EMAIL: z.string().email(),
  LOCK_PROVIDER: z.enum(["mock", "ttlock"]).default("mock"),
  ALLOW_MOCK_LOCKS_IN_PRODUCTION: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  TTLOCK_API_BASE: z.string().url().optional(),
  TTLOCK_ACCESS_TOKEN: z.string().optional(),
  CREDENTIAL_ENCRYPTION_KEY: z.string().regex(/^[0-9a-f]{64}$/).optional(),
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  ALLOW_IN_MEMORY_RATE_LIMITS: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  RELOCK_SECONDS: z.coerce.number().int().min(1).max(3600).default(30),
  CRON_SECRET: z.string().min(16).optional(),
  AUTH_GOOGLE_ID: optionalNonEmpty,
  AUTH_GOOGLE_SECRET: optionalNonEmpty,
  SHARING_ENABLED: z.enum(["true", "false"]).default("true").transform((value) => value === "true"),
  LOCK_COMMANDS_ENABLED: z.enum(["true", "false"]).default("true").transform((value) => value === "true"),
  E2E: z.enum(["1"]).optional(),
})

export type Env = z.infer<typeof envSchema>

export function parseEnv(source: Record<string, string | undefined>): Env {
  return envSchema.parse(source)
}

let cached: Env | null = null

export function getEnv(): Env {
  cached ??= parseEnv(process.env)
  return cached
}

export function resetEnvCacheForTests(): void {
  cached = null
}
