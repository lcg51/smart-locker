import { expect, it, vi } from "vitest"

vi.mock("@/auth", () => ({
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

import { signInWithGoogle } from "@/app/auth/actions"
import { signIn } from "@/auth"

it("starts Google sign-in and returns to the dashboard", async () => {
  await signInWithGoogle()

  expect(signIn).toHaveBeenCalledWith("google", { redirectTo: "/dashboard" })
})
