import { describe, expect, it } from "vitest"
import { isGoogleSignInEnabled } from "@/lib/auth/google-enabled"

describe("isGoogleSignInEnabled", () => {
  it("is enabled only when both the client id and the secret are set", () => {
    expect(isGoogleSignInEnabled({ AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "secret" })).toBe(true)
  })

  it("is disabled when either value is missing or empty", () => {
    expect(isGoogleSignInEnabled({ AUTH_GOOGLE_ID: undefined, AUTH_GOOGLE_SECRET: undefined })).toBe(false)
    expect(isGoogleSignInEnabled({ AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: undefined })).toBe(false)
    expect(isGoogleSignInEnabled({ AUTH_GOOGLE_ID: undefined, AUTH_GOOGLE_SECRET: "secret" })).toBe(false)
    expect(isGoogleSignInEnabled({ AUTH_GOOGLE_ID: "", AUTH_GOOGLE_SECRET: "secret" })).toBe(false)
  })
})
