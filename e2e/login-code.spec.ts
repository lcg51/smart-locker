import { expect, test } from "@playwright/test"
import { storeLoginCode } from "../lib/auth/login-code"
import { prisma } from "../lib/db"
import { en } from "../lib/i18n/dictionaries/en"

const EMAIL = "ana@example.com"

function secret(): string {
  const value = process.env.AUTH_SECRET
  if (!value) throw new Error("AUTH_SECRET is required for the E2E login code")
  return value
}

test.afterEach(async () => {
  await prisma.$executeRaw`delete from "VerificationToken" where identifier = ${`code:${EMAIL}`}`
})

test("a valid code signs the resident in within the same browser", async ({ page }) => {
  const code = await storeLoginCode({ email: EMAIL, secret: secret() })

  await page.goto("/auth/check-email")
  await page.getByLabel(en.auth.emailLabel).fill(EMAIL)
  await page.getByLabel(en.auth.codeLabel).fill(code)
  await page.getByRole("button", { name: en.auth.codeSubmit }).click()

  await expect(page).toHaveURL(/\/dashboard$/)
  await page.goto("/dashboard/settings")
  await expect(page).toHaveURL(/\/dashboard\/settings$/)
})

test("a wrong code shows an inline error and keeps the resident on the page", async ({ page }) => {
  await storeLoginCode({ email: EMAIL, secret: secret(), code: "123456" })

  await page.goto("/auth/check-email")
  await page.getByLabel(en.auth.emailLabel).fill(EMAIL)
  await page.getByLabel(en.auth.codeLabel).fill("654321")
  await page.getByRole("button", { name: en.auth.codeSubmit }).click()

  await expect(page.getByText(en.auth.notice.code, { exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\/auth\/check-email$/)
})

test("a code cannot be used twice", async ({ page, browser }) => {
  const code = await storeLoginCode({ email: EMAIL, secret: secret(), code: "246810" })

  await page.goto("/auth/check-email")
  await page.getByLabel(en.auth.emailLabel).fill(EMAIL)
  await page.getByLabel(en.auth.codeLabel).fill(code)
  await page.getByRole("button", { name: en.auth.codeSubmit }).click()
  await expect(page).toHaveURL(/\/dashboard$/)

  const replayContext = await browser.newContext()
  const replay = await replayContext.newPage()
  await replay.goto("/auth/check-email")
  await replay.getByLabel(en.auth.emailLabel).fill(EMAIL)
  await replay.getByLabel(en.auth.codeLabel).fill(code)
  await replay.getByRole("button", { name: en.auth.codeSubmit }).click()

  await expect(replay.getByText(en.auth.notice.code, { exact: true })).toBeVisible()
  await replayContext.close()
})
