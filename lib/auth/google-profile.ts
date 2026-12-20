type GoogleIdentity = {
  sub: string
  name?: string | null
  email?: string | null
  picture?: string | null
}

// Only Google's boolean `true` counts: a string or missing claim is not verified.
export function isGoogleEmailVerified(profile: { email_verified?: unknown } | null | undefined): boolean {
  return profile?.email_verified === true
}

export function isGoogleSignInRefused(
  account: { provider: string } | null | undefined,
  profile: { email_verified?: unknown } | null | undefined,
): boolean {
  return account?.provider === "google" && !isGoogleEmailVerified(profile)
}

// Same mapping as Auth.js's default OIDC profile, but with the email lowercased so it
// matches the lowercased email stored for provisioned users.
export function mapGoogleProfile(profile: GoogleIdentity) {
  return {
    id: profile.sub,
    name: profile.name ?? undefined,
    email: profile.email?.trim().toLowerCase() ?? undefined,
    image: profile.picture ?? undefined,
  }
}
