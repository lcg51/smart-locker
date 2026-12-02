# Google Sign-In Design

**Date:** 2026-12-02
**Status:** Approved in conversation; implementation follows the plan in `docs/superpowers/plans/2026-12-02-google-sign-in.md`.

## Intent

Pilot testers cannot receive magic links until the app sends mail from a verified domain. Resend's `onboarding@resend.dev` only delivers to the account owner, so invited residents other than the owner cannot sign in. Add Google sign-in as a second way to sign in. It needs no domain, so the pilot can proceed without buying one.

## Goals

- An invited resident with a Google account can sign in from `/auth` without a magic-link email.
- The invite list stays the only gate: `AllowedEmail` decides access, whichever provider is used.
- Magic-link sign-in keeps working unchanged for residents who use it.
- Deployments without Google credentials keep working exactly as before.

## Non-goals

- Other providers (Microsoft, Apple, passkeys).
- Replacing the magic link.
- Google Workspace domain restrictions.

## Constraints

- No custom domain. Redirect URI is `<APP_URL>/api/auth/callback/google`, so it works on the `*.vercel.app` production URL.
- Google OAuth app stays in "Testing" mode with testers added as test users (up to 100). Only the `openid`, `email`, and `profile` scopes are requested, which do not require Google verification.
- Invitees must sign in with a Google account using the same address the operator invited.

## Approaches considered

1. **Google sign-in next to the magic link (chosen).** No domain needed. Google verifies the email, so the existing `resolveSignIn` invite check applies unchanged.
2. **Magic links through Gmail SMTP.** Works for any address but caps volume at roughly 500 emails a day and risks spam. Kept as the fallback if a tester has no Google account.
3. **Passkeys.** No email, but Auth.js v5 has no stable passkey provider, and each tester still needs a first sign-in path. Rejected for the pilot.

## Design

- **Config:** `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are optional in `lib/env.ts`. Google sign-in is enabled only when both are set (`isGoogleSignInEnabled`). A partially configured pair leaves Google disabled rather than registering a broken provider.
- **Auth.js:** `auth.ts` registers the Google provider only when enabled, with `allowDangerousEmailAccountLinking: true`. This is required: without it, an invited user created by provisioning or a previous magic link fails with `OAuthAccountNotLinked`. Google only returns verified emails, so linking by email is safe here.
- **Invite gate:** unchanged. The existing `signIn` callback (`resolveSignIn`) checks the email Google returns against `AllowedEmail`.
- **Server action:** `signInWithGoogle` in `app/auth/actions.ts` calls `signIn("google", { redirectTo: "/dashboard" })`. It does not catch errors, because OAuth failures return through the `pages.error` redirect to `/auth?error=...`.
- **UI:** the "Continue with Google" button appears below the email form, separated by a divider, and only when Google is enabled. The copy is in `en.ts` and `es.ts`.
- **Errors:** OAuth errors on `/auth` reuse the existing neutral "unavailable" notice (`authNoticeKey` already maps unknown codes to it). No new error copy is needed.

## Left to the plan

- Exact file edits, test cases, and command outputs.
- README and `.env.example` updates for the Google Cloud setup.
- Manual end-to-end check with real Google credentials; automated tests cannot exercise Google's consent screen.
