import { createHmac } from "node:crypto"
import { ActorType, LockAction, LockStatus } from "@prisma/client"
import { prisma } from "@/lib/db"
import { sendGuestUnlockEmail } from "@/lib/email"
import { getEnv } from "@/lib/env"
import { getLockProvider } from "@/lib/locks"
import type { LockProvider } from "@/lib/locks/types"
import { isLocale } from "@/lib/i18n/config"
import { getRateLimiter } from "@/lib/rate-limit"
import type { RateLimiter } from "@/lib/rate-limit"
import { isLockCommandsEnabled, isSharingEnabled } from "@/lib/ops/controls"
import { hashShareToken } from "@/lib/shares/token"
import type { GuestUnlockEmailInput, GuestUnlockEmailSender } from "@/lib/email"

export type GrantFailure = {
  ok: false
  reason: "not_found" | "revoked" | "expired" | "exhausted" | "sharing_disabled" | "commands_disabled"
}

type ResolvedGrantData = {
  id: string
  guestLabel: string | null
  expiresAt: Date
  maxUses: number
  usedCount: number
  locker: {
    id: string
    name: string
    vendorLockId: string
    relockAt: Date | null
    user: {
      email: string | null
      guestUnlockEmails: boolean
      locale: string
    }
  }
}

export type ResolvedGrant = { ok: true; grant: ResolvedGrantData }

export type RedeemResult =
  | { ok: true; relockAt: Date }
  | { ok: false; reason: GrantFailure["reason"] | "rate_limited" | "lock_failed" }

export type RedeemInput = {
  token: string
  ip: string
  provider?: LockProvider
  limiter?: RateLimiter
  sendEmail?: GuestUnlockEmailSender
  now?: Date
  relockSeconds?: number
}

async function resolveShareTokenAt(token: string, now: Date): Promise<ResolvedGrant | GrantFailure> {
  if (!isSharingEnabled()) return { ok: false, reason: "sharing_disabled" }
  if (!isLockCommandsEnabled()) return { ok: false, reason: "commands_disabled" }

  const grant = await prisma.shareGrant.findUnique({
    where: { tokenHash: hashShareToken(token) },
    select: {
      id: true,
      guestLabel: true,
      expiresAt: true,
      maxUses: true,
      usedCount: true,
      revokedAt: true,
      locker: {
        select: {
          id: true,
          name: true,
          vendorLockId: true,
          relockAt: true,
          user: {
            select: {
              email: true,
              guestUnlockEmails: true,
              locale: true,
            },
          },
        },
      },
    },
  })

  if (!grant) return { ok: false, reason: "not_found" }
  if (grant.revokedAt) return { ok: false, reason: "revoked" }
  if (grant.expiresAt <= now) return { ok: false, reason: "expired" }
  if (grant.usedCount >= grant.maxUses) return { ok: false, reason: "exhausted" }

  return {
    ok: true,
    grant: {
      id: grant.id,
      guestLabel: grant.guestLabel,
      expiresAt: grant.expiresAt,
      maxUses: grant.maxUses,
      usedCount: grant.usedCount,
      locker: grant.locker,
    },
  }
}

export function resolveShareToken(token: string): Promise<ResolvedGrant | GrantFailure> {
  return resolveShareTokenAt(token, new Date())
}

export type RelockState = { relockAt: Date | null }

export async function resolveRelockState(token: string): Promise<RelockState> {
  const grant = await prisma.shareGrant.findUnique({
    where: { tokenHash: hashShareToken(token) },
    select: { locker: { select: { relockAt: true } } },
  })

  return { relockAt: grant?.locker.relockAt ?? null }
}

function hashIp(ip: string): string {
  return createHmac("sha256", getEnv().AUTH_SECRET).update(`share-ip:${ip}`).digest("hex")
}

type UnlockConfirmation = "unlocked" | "locked" | "unknown"

async function confirmUnlock(provider: LockProvider, vendorLockId: string): Promise<UnlockConfirmation> {
  try {
    const state = await provider.getState(vendorLockId)
    if (state.status === "unlocked" || state.status === "locked") return state.status
    return "unknown"
  } catch {
    return "unknown"
  }
}

async function releaseClaimAndRecordFailure(input: {
  grantId: string
  lockerId: string
  ipHash: string
  errorCode: string
  relockAt: Date
  restoreRelockAt: Date | null
}): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      UPDATE "ShareGrant"
      SET "usedCount" = GREATEST("usedCount" - 1, 0)
      WHERE "id" = ${input.grantId}
    `
    await tx.locker.updateMany({
      where: { id: input.lockerId, relockAt: input.relockAt },
      data: { relockAt: input.restoreRelockAt },
    })
    await tx.lockEvent.create({
      data: {
        lockerId: input.lockerId,
        grantId: input.grantId,
        actorType: ActorType.GUEST,
        action: LockAction.UNLOCK,
        success: false,
        errorCode: input.errorCode,
        ipHash: input.ipHash,
      },
    })
  })
}

export async function redeemShareToken({
  token,
  ip,
  provider,
  limiter = getRateLimiter(),
  sendEmail = sendGuestUnlockEmail,
  now = new Date(),
  relockSeconds = getEnv().RELOCK_SECONDS,
}: RedeemInput): Promise<RedeemResult> {
  if (!isSharingEnabled()) return { ok: false, reason: "sharing_disabled" }
  if (!isLockCommandsEnabled()) return { ok: false, reason: "commands_disabled" }

  const lockProvider = provider ?? await getLockProvider()
  const tokenHash = hashShareToken(token)
  const relockAt = new Date(now.getTime() + relockSeconds * 1000)

  const ipAllowed = await limiter.check(`share:ip:${ip}`, 10, 60_000)
  if (!ipAllowed) return { ok: false, reason: "rate_limited" }
  const tokenAllowed = await limiter.check(`share:token:${tokenHash}`, 20, 60_000)
  if (!tokenAllowed) return { ok: false, reason: "rate_limited" }

  const resolved = await resolveShareTokenAt(token, now)
  if (!resolved.ok) return resolved

  const { grant } = resolved
  const claimed = await prisma.$executeRaw`
    UPDATE "ShareGrant"
    SET "usedCount" = "usedCount" + 1
    WHERE "tokenHash" = ${tokenHash}
      AND "revokedAt" IS NULL
      AND "expiresAt" > ${now}
      AND "usedCount" < "maxUses"
  `
  if (claimed === 0) {
    const current = await resolveShareTokenAt(token, now)
    return current.ok ? { ok: false, reason: "exhausted" } : current
  }

  const ipHash = hashIp(ip)

  // Persist the deadline before the hardware changes so a crash or persistence
  // failure after the unlock still leaves the cron a deadline to enforce. The
  // previous deadline is read under a row lock so a failed unlock can restore
  // an earlier guest's deadline instead of clearing it.
  const previousRelockAt = await prisma.$transaction(async (tx) => {
    const [current] = await tx.$queryRaw<{ relockAt: Date | null }[]>`
      SELECT "relockAt" FROM "Locker" WHERE "id" = ${grant.locker.id} FOR UPDATE
    `
    await tx.locker.update({
      where: { id: grant.locker.id },
      data: { relockAt },
    })
    return current?.relockAt ?? null
  })

  let errorCode: string | null = null
  let restoreRelockAt = previousRelockAt
  try {
    const result = await lockProvider.unlock(grant.locker.vendorLockId)
    if (!result.success) errorCode = result.errorCode
  } catch {
    // A timeout can happen after the lock has moved, so ask the lock before
    // deciding whether the unlock failed.
    const confirmation = await confirmUnlock(lockProvider, grant.locker.vendorLockId)
    if (confirmation !== "unlocked") {
      errorCode = "provider_error"
      // Unknown state: keep the deadline so the cron locks the door if it moved.
      if (confirmation === "unknown") restoreRelockAt = relockAt
    }
  }

  if (errorCode) {
    await releaseClaimAndRecordFailure({
      grantId: grant.id,
      lockerId: grant.locker.id,
      ipHash,
      errorCode,
      relockAt,
      restoreRelockAt,
    })
    return { ok: false, reason: "lock_failed" }
  }

  await prisma.$transaction([
    prisma.locker.update({
      where: { id: grant.locker.id },
      data: { status: LockStatus.UNLOCKED, lastSyncedAt: now },
    }),
    prisma.lockEvent.create({
      data: {
        lockerId: grant.locker.id,
        grantId: grant.id,
        actorType: ActorType.GUEST,
        action: LockAction.UNLOCK,
        success: true,
        ipHash,
        createdAt: now,
      },
    }),
  ])

  if (grant.locker.user.guestUnlockEmails && grant.locker.user.email) {
    const email: GuestUnlockEmailInput = {
      to: grant.locker.user.email,
      lockerName: grant.locker.name,
      guestLabel: grant.guestLabel,
      unlockedAt: now,
      locale: isLocale(grant.locker.user.locale) ? grant.locker.user.locale : "en",
    }
    try {
      await sendEmail(email)
    } catch {
      console.error("Guest unlock notification failed")
    }
  }

  return { ok: true, relockAt }
}
