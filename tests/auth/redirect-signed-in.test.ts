import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ auth: vi.fn(), redirect: vi.fn() }))

vi.mock("@/auth", () => ({ auth: mocks.auth }))
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }))

import { redirectIfSignedIn } from "@/lib/auth/session"

beforeEach(() => {
  mocks.auth.mockReset()
  mocks.redirect.mockReset()
})

describe("redirectIfSignedIn", () => {
  it("sends a signed-in resident to the dashboard", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "user-1", email: "ana@example.com" } })

    await redirectIfSignedIn()

    expect(mocks.redirect).toHaveBeenCalledWith("/dashboard")
  })

  it("lets an anonymous visitor through", async () => {
    mocks.auth.mockResolvedValue(null)

    await redirectIfSignedIn()

    expect(mocks.redirect).not.toHaveBeenCalled()
  })
})
