import { expect, test } from "@playwright/test"
import { prisma } from "../lib/db"
import { en } from "../lib/i18n/dictionaries/en"

const UNINVITED = "uninvited-request@example.com"

test.beforeEach(async () => {
  await prisma.allowedEmail.deleteMany({ where: { email: UNINVITED } })
  await prisma.$executeRaw`delete from "VerificationToken" where identifier = ${UNINVITED}`
})

test.afterEach(async () => {
  await prisma.$executeRaw`delete from "VerificationToken" where identifier = ${UNINVITED}`
})

test("an uninvited address lands on the same check-email page as an invited one and gets no link", async ({ page }) => {
  await page.goto("/auth")
  await page.getByLabel(en.auth.emailLabel).fill(UNINVITED)
  await page.getByRole("button", { name: en.auth.send }).click()

  await expect(page).toHaveURL(/\/auth\/check-email\?provider=resend&type=email$/)
  await expect(page.getByText(en.auth.notice.link, { exact: true })).toHaveCount(0)
  expect(await prisma.verificationToken.count({ where: { identifier: UNINVITED } })).toBe(0)
})
