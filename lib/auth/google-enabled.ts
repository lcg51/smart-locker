import type { Env } from "@/lib/env"

type GoogleCredentials = Pick<Env, "AUTH_GOOGLE_ID" | "AUTH_GOOGLE_SECRET">

export function isGoogleSignInEnabled(
  env: GoogleCredentials,
): env is GoogleCredentials & { AUTH_GOOGLE_ID: string; AUTH_GOOGLE_SECRET: string } {
  return Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET)
}
