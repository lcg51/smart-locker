import { beforeEach, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  headers: vi.fn(),
  resolveSignIn: vi.fn(),
  signInCallback: undefined as
    | undefined
    | ((args: { user: { email: string }; email?: { verificationRequest: boolean } }) => Promise<unknown>),
}))

vi.mock("next-auth", () => ({
  default: (config: { callbacks: { signIn: typeof mocks.signInCallback } }) => {
    mocks.signInCallback = config.callbacks.signIn
    return { handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() }
  },
}))

vi.mock("next/headers", () => ({
  headers: mocks.headers,
  cookies: async () => ({ get: () => undefined }),
}))

vi.mock("@/lib/auth/sign-in-callback", () => ({
  resolveSignIn: mocks.resolveSignIn,
}))

import "@/auth"

const EMAIL = "ana@example.com"

beforeEach(() => {
  mocks.headers.mockReset()
  mocks.headers.mockResolvedValue(new Headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.7" }))
  mocks.resolveSignIn.mockReset()
  mocks.resolveSignIn.mockResolvedValue(true)
})

it("does not read request headers for a Google sign-in", async () => {
  await mocks.signInCallback?.({ user: { email: EMAIL } })

  expect(mocks.headers).not.toHaveBeenCalled()
  expect(mocks.resolveSignIn).toHaveBeenCalledWith(EMAIL, expect.any(Function), {
    verificationRequest: false,
    ip: "unknown",
  })
})

it("passes the proxy-appended x-forwarded-for address, not the client-prepended one", async () => {
  await mocks.signInCallback?.({ user: { email: EMAIL }, email: { verificationRequest: true } })

  expect(mocks.headers).toHaveBeenCalledTimes(1)
  expect(mocks.resolveSignIn).toHaveBeenCalledWith(EMAIL, expect.any(Function), {
    verificationRequest: true,
    ip: "203.0.113.7",
  })
})
