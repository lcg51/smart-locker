# Resident sign-in in the browser

Status: accepted for the pilot. Device test pending.

## Context

Magic-link sign-in verifies the token in `/api/auth/callback/resend` and sets the session cookie in the browser that opens the link. The phone's mail app chooses which app opens the link, so a resident who requests the link from the home-screen app can end up signed in only in the browser, and the reverse. The cookie cannot move between those contexts.

## Options considered

| Option | Effort | Fixes the split | Decision |
| --- | --- | --- | --- |
| 1. Document a browser-first flow and keep magic links | Low | Partly; relies on residents following instructions | Adopted |
| 2. Make the browser the default and the home-screen app optional | Low | Yes for the pilot; one context | Adopted |
| 3. Show a 6-digit code in the email and enter it in the app | Medium to high | Yes, in every app and browser | Fallback if needed |
| 4. Device-bound polling handoff | High | Yes | Rejected for the pilot |
| 5. Android Trusted Web Activity or native wrapper | High | Android only | Rejected for the pilot |
| 6. Manifest `launch_handler` | Low | Partly; Chromium only, no cookie change | Rejected |

## Decision

- Residents sign in and use Smart Locker in the browser they normally use.
- The home-screen install is optional and is not required for any step.
- Each resident phone runs the sign-in context check in `docs/pilot-setup-guide.md` (section 5) before the home-screen app is recommended to that resident.

## Revisit

Move to option 3 if the device test shows residents routinely end up signed in the wrong context, or if support requests about being signed out of the home-screen app keep coming in.

## Device test results

Record one row per device and OS version. Results apply only to the versions tested.

| Date | Device and OS | Mail app | Step 1 link opened in | Step 2 installed app signed in | Step 3 installed app signed in after link | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| pending | | | | | | |
