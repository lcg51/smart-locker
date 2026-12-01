# Resident sign-in: magic link and in-app code

Status: accepted for the pilot. The code path is built and tested; device test pending.

## Context

Magic-link sign-in verifies the token in `/api/auth/callback/resend` and sets the session cookie in the browser that opens the link. The phone's mail app chooses which app opens the link. On iPhone, a link requested from the Home Screen app opens in Safari, so the session lands in Safari and the Home Screen app stays signed out.

The device test confirmed this. Installing the app after signing in in Safari carried the session over, but that copy happens only at install time. A later sign-in requested from inside the app did not sign the app in.

## Options considered

| Option | Effort | Fixes the split | Decision |
| --- | --- | --- | --- |
| 1. Browser-first guidance and magic links only | Low | No; the device test showed the app stays signed out after a re-login | Superseded |
| 2. Make the browser the default and the home-screen app optional | Low | No on its own; residents who use the app still get stuck | Superseded |
| 3. Show a 6-digit code in the email and enter it in the app | Medium | Yes, in every app and browser | Adopted |
| 4. Device-bound polling handoff | High | Yes | Rejected for the pilot |
| 5. Android Trusted Web Activity or native wrapper | High | Android only | Rejected for the pilot |
| 6. Manifest `launch_handler` | Low | Partly; Chromium only, no cookie change | Rejected |

## Decision

- Every sign-in email keeps the magic link and adds a 6-digit code.
- The link still signs in the browser that opens it.
- The code is entered on `/auth/check-email`, in whichever app or browser the resident is using. The app signs the resident in there.
- Codes expire after 10 minutes, are stored hashed under the `code:<email>` identifier, and only the newest code for an email is valid. A code is single-use.
- Entering a code creates a one-minute link token and sends the browser to Auth.js's normal callback, so the allowlist and the session cookie are the same as for a link.
- Code attempts are limited to 5 per email and 20 per IP in 10 minutes. The request limit for links is unchanged.
- The home-screen install stays optional.

## Revisit

If residents still end up signed out after the code path is in use, check the device test table and the server logs for `rate_limited` or `invalid` results before changing the design.

## Device test results

Record one row per device and OS version. Results apply only to the versions tested.

| Date | Device and OS | Mail app | Step 1 link signs in browser | Step 2 installed app signed in | Step 3 code signs in app | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| pending | | | | | | |
