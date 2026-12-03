import { expect, test } from "@playwright/test"
import { en } from "../lib/i18n/dictionaries/en"
import { signIn } from "./helpers"

test("a signed-in resident opening the check-email page is sent to the dashboard", async ({ context, page }) => {
  await signIn(context)

  await page.goto("/auth/check-email")

  await expect(page).toHaveURL(/\/dashboard$/)
})

test("a signed-in resident opening the sign-in page is sent to the dashboard", async ({ context, page }) => {
  await signIn(context)

  await page.goto("/auth")

  await expect(page).toHaveURL(/\/dashboard$/)
})

test("an anonymous visitor can open the check-email page", async ({ page }) => {
  await page.goto("/auth/check-email")

  await expect(page).toHaveURL(/\/auth\/check-email$/)
  await expect(page.getByRole("heading", { name: en.auth.checkEmailTitle })).toBeVisible()
})
