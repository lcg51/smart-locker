import { describe, expect, it } from "vitest"
import { mapGoogleProfile } from "@/lib/auth/google-profile"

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
