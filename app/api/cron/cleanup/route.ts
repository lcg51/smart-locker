import { isAuthorizedCronRequest } from "@/lib/cron/auth"
import { getEnv } from "@/lib/env"
import { cleanupExpiredData } from "@/lib/privacy/cleanup"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const secret = getEnv().CRON_SECRET
  if (!secret) return Response.json({ error: "cron_not_configured" }, { status: 503 })
  if (!isAuthorizedCronRequest(request.headers.get("authorization"), secret)) {
    return Response.json({ error: "unauthorized" }, { status: 401 })
  }

  return Response.json(await cleanupExpiredData())
}
