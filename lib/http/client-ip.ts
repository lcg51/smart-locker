export function clientIpFromHeaders(get: (name: string) => string | null): string {
  const entries = (get("x-forwarded-for") ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
  return entries[entries.length - 1] ?? "unknown"
}
