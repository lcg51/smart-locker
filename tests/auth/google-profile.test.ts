import { describe, expect, it } from "vitest"
import { isGoogleEmailVerified, isGoogleSignInRefused, mapGoogleProfile } from "@/lib/auth/google-profile"

describe("isGoogleEmailVerified", () => {
  it("accepts only a boolean true email_verified claim", () => {
    expect(isGoogleEmailVerified({ email_verified: true })).toBe(true)
  })

  it("rejects an unverified email", () => {
    expect(isGoogleEmailVerified({ email_verified: false })).toBe(false)
  })

  it("rejects a missing email_verified claim", () => {
    expect(isGoogleEmailVerified({})).toBe(false)
    expect(isGoogleEmailVerified({ email_verified: undefined })).toBe(false)
  })

  it("rejects a null email_verified claim", () => {
    expect(isGoogleEmailVerified({ email_verified: null })).toBe(false)
  })

  it("rejects the string \"true\"", () => {
    expect(isGoogleEmailVerified({ email_verified: "true" })).toBe(false)
  })

  it("rejects a missing profile", () => {
    expect(isGoogleEmailVerified(null)).toBe(false)
    expect(isGoogleEmailVerified(undefined)).toBe(false)
  })
})

describe("isGoogleSignInRefused", () => {
  it("refuses a Google sign-in whose email is not verified", () => {
    expect(isGoogleSignInRefused({ provider: "google" }, { email_verified: false })).toBe(true)
    expect(isGoogleSignInRefused({ provider: "google" }, { email_verified: "true" })).toBe(true)
    expect(isGoogleSignInRefused({ provider: "google" }, undefined)).toBe(true)
  })

  it("allows a Google sign-in whose email is verified", () => {
    expect(isGoogleSignInRefused({ provider: "google" }, { email_verified: true })).toBe(false)
  })

  it("leaves the magic-link path alone", () => {
    expect(isGoogleSignInRefused({ provider: "resend" }, undefined)).toBe(false)
    expect(isGoogleSignInRefused(null, undefined)).toBe(false)
  })
})

describe("mapGoogleProfile", () => {
  it("maps the Google identity to the Auth.js user shape", () => {
    expect(mapGoogleProfile({ sub: "1234", name: "Ana", email: "ana@example.com", picture: "https://img" }))
      .toEqual({ id: "1234", name: "Ana", email: "ana@example.com", image: "https://img" })
  })

  it("lowercases the email so it matches the provisioned, lowercased user", () => {
    expect(mapGoogleProfile({ sub: "1234", email: "Ana.Lopez@Example.com" }).email)
      .toBe("ana.lopez@example.com")
  })
})
