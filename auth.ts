import { headers } from "next/headers"
import NextAuth from "next-auth"
import Google from "next-auth/providers/google"
import Resend from "next-auth/providers/resend"
import { adapter } from "@/lib/auth/adapter"
import { isGoogleSignInEnabled } from "@/lib/auth/google-enabled"
import { isGoogleSignInRefused, mapGoogleProfile } from "@/lib/auth/google-profile"
import { storeLoginCode } from "@/lib/auth/login-code"
import { resolveSignIn } from "@/lib/auth/sign-in-callback"
import { sendMagicLinkEmail, resolveMagicLinkLocale } from "@/lib/email/magic-link"
import { getLocale } from "@/lib/i18n/server"
import { getEnv } from "@/lib/env"
import { clientIpFromHeaders } from "@/lib/http/client-ip"

const env = getEnv()

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter,
  session: { strategy: "database", maxAge: 30 * 24 * 60 * 60 },
  providers: [
    Resend({
      from: env.EMAIL_FROM,
      apiKey: env.RESEND_API_KEY,
      async sendVerificationRequest({ identifier, url }) {
        const locale = await resolveMagicLinkLocale(getLocale)
        const code = await storeLoginCode({ email: identifier, secret: env.AUTH_SECRET })
        await sendMagicLinkEmail({ to: identifier, url, code, locale })
      },
    }),
    ...(isGoogleSignInEnabled(env)
      ? [
          Google({
            clientId: env.AUTH_GOOGLE_ID,
            clientSecret: env.AUTH_GOOGLE_SECRET,
            profile: mapGoogleProfile,
            // Google returns verified emails only, so linking an invited account by email is safe.
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
  ],
  pages: { signIn: "/auth", verifyRequest: "/auth/check-email", error: "/auth" },
  callbacks: {
    async signIn({ user, account, profile, email }) {
      if (isGoogleSignInRefused(account, profile)) return "/auth?error=not_invited"
      const verificationRequest = Boolean(email?.verificationRequest)
      const requestHeaders = verificationRequest ? await headers() : undefined
      return resolveSignIn(user.email, getLocale, {
        verificationRequest,
        ip: requestHeaders ? clientIpFromHeaders((name) => requestHeaders.get(name)) : "unknown",
      })
    },
    async session({ session, user }) {
      session.user.id = user.id
      return session
    },
  },
})
