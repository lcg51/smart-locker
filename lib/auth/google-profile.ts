type GoogleIdentity = {
  sub: string
  name?: string | null
  email?: string | null
  picture?: string | null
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
