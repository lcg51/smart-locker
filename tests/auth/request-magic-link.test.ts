import { expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  checkMagicLinkRateLimit: vi.fn(),
}))

vi.mock("@/auth", () => ({
  signIn: mocks.signIn,
  signOut: vi.fn(),
}))

vi.mock("@/lib/auth/rate-limit", () => ({
  checkMagicLinkRateLimit: mocks.checkMagicLinkRateLimit,
}))

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => undefined }),
}))

import { requestMagicLink } from "@/app/auth/actions"

it("hands every magic-link request to Auth.js once, leaving the limit to the sign-in callback", async () => {
  const form = new FormData()
  form.set("email", "ana@example.com")

  await requestMagicLink({ error: null, at: 0 }, form)

  expect(mocks.checkMagicLinkRateLimit).not.toHaveBeenCalled()
  expect(mocks.signIn).toHaveBeenCalledTimes(1)
  expect(mocks.signIn).toHaveBeenCalledWith("resend", {
    email: "ana@example.com",
    redirectTo: "/dashboard",
  })
})
