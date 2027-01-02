import { createHash, timingSafeEqual } from "node:crypto"

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest()
}

// Hash both sides first so timingSafeEqual always compares equal-length inputs
// and the comparison does not reveal where a guessed token diverges.
export function isAuthorizedCronRequest(authorization: string | null, secret: string): boolean {
  return timingSafeEqual(digest(authorization ?? ""), digest(`Bearer ${secret}`))
}
