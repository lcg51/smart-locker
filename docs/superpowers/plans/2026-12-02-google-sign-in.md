# Google Sign-In Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (chosen for this run) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let invited residents sign in with Google from `/auth`, without a verified mail domain, while keeping `AllowedEmail` as the only access gate.

**Architecture:** Auth.js (next-auth 5.0.0-beta.32) gets a second, conditionally registered Google provider next to the Resend magic link. Config gates it, the existing `signIn` callback keeps enforcing the invite list, and the login page shows a Google button only when configured.

**Tech Stack:** Next.js 16 App Router, next-auth 5 beta, Prisma, Zod, Vitest, TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-02-google-sign-in-design.md`

## Global Constraints

- Google sign-in is enabled only when both `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are non-empty.
- The invite list (`AllowedEmail`, checked by `resolveSignIn`) decides access for every provider. Do not add a Google-specific access path.
- Google provider option: `allowDangerousEmailAccountLinking: true`, exactly.
- The OAuth redirect URI is `<APP_URL>/api/auth/callback/google`; no other callback path.
- Copy: en `auth.google` = `"Continue with Google"`, en `auth.or` = `"or"`; es `auth.google` = `"Continuar con Google"`, es `auth.or` = `"o"`.
- Do not add a new notice key or new error copy for OAuth failures; they map to the existing `unavailable` notice.
- Test command for every task: `pnpm test` (this is the whole suite, not one file).

## Review Focus

- A Google account whose email is not on the invite list is refused and sees the neutral "not invited" notice (covered by existing `tests/auth/sign-in-callback.test.ts`; wiring checked in Task 2 manual step).
- A resident already provisioned by email (no Google account yet) signs in with Google using the same address and lands on the dashboard, not on an `OAuthAccountNotLinked` error (Task 2 manual step; the flag in Task 2 is what makes it work).
- Deployments with no Google variables render the same `/auth` page as before, with no button and no error (Task 1 test: `isGoogleSignInEnabled` is false for missing values).
- A partially configured pair (only the ID or only the secret) does not register a broken provider or show a button (Task 1 test).
- A user who cancels at Google's consent screen returns to `/auth` with the neutral notice and no crash (Task 4 manual step).

## File Structure

- Modify `lib/env.ts`: optional Google variables in the Zod schema.
- Create `lib/auth/google-enabled.ts`: the one predicate that decides whether Google is on. Used by `auth.ts` and `app/auth/page.tsx`, so the button and the provider can never disagree.
- Modify `auth.ts`: conditionally register the Google provider.
- Modify `app/auth/actions.ts`: add `signInWithGoogle`.
- Modify `components/auth-form.tsx`: render the Google button and divider when enabled.
- Modify `app/auth/page.tsx`: compute `googleEnabled` and pass it to `AuthForm`.
- Modify `lib/i18n/dictionaries/en.ts` and `es.ts`: new copy.
- Modify `.env.example` and `README.md`: setup instructions.
- Tests: `tests/auth/google-enabled.test.ts`, `tests/env.test.ts` (extend), `tests/auth/google-sign-in-action.test.ts`, `tests/auth/google-copy.test.ts`.

---

### Task 1: Optional Google configuration and the enable predicate

**Files:**
- Modify: `lib/env.ts`
- Create: `lib/auth/google-enabled.ts`
- Test: `tests/auth/google-enabled.test.ts`
- Test (extend): `tests/env.test.ts`

**Interfaces:**
- Consumes: `Env` type from `lib/env.ts`.
- Produces: `isGoogleSignInEnabled(env: Pick<Env, "AUTH_GOOGLE_ID" | "AUTH_GOOGLE_SECRET">): env is Pick<Env, "AUTH_GOOGLE_ID" | "AUTH_GOOGLE_SECRET"> & { AUTH_GOOGLE_ID: string; AUTH_GOOGLE_SECRET: string }`. A type predicate, so callers get `string` (not `string | undefined`) when enabled.

- [ ] **Step 1: Write the failing test for the predicate**

`tests/auth/google-enabled.test.ts`:

```ts
import { describe, expect, it } from "vitest"
import { isGoogleSignInEnabled } from "@/lib/auth/google-enabled"

describe("isGoogleSignInEnabled", () => {
  it("is enabled only when both the client id and the secret are set", () => {
    expect(isGoogleSignInEnabled({ AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "secret" })).toBe(true)
  })

  it("is disabled when either value is missing or empty", () => {
    expect(isGoogleSignInEnabled({ AUTH_GOOGLE_ID: undefined, AUTH_GOOGLE_SECRET: undefined })).toBe(false)
    expect(isGoogleSignInEnabled({ AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: undefined })).toBe(false)
    expect(isGoogleSignInEnabled({ AUTH_GOOGLE_ID: undefined, AUTH_GOOGLE_SECRET: "secret" })).toBe(false)
    expect(isGoogleSignInEnabled({ AUTH_GOOGLE_ID: "", AUTH_GOOGLE_SECRET: "secret" })).toBe(false)
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm test -- tests/auth/google-enabled.test.ts`
Expected: FAIL, `Failed to load url @/lib/auth/google-enabled` (module does not exist).

- [ ] **Step 3: Add the optional variables and the predicate**

In `lib/env.ts`, add to the schema after `CRON_SECRET`:

```ts
  AUTH_GOOGLE_ID: z.string().min(1).optional(),
  AUTH_GOOGLE_SECRET: z.string().min(1).optional(),
```

Create `lib/auth/google-enabled.ts`:

```ts
import type { Env } from "@/lib/env"

type GoogleCredentials = Pick<Env, "AUTH_GOOGLE_ID" | "AUTH_GOOGLE_SECRET">

export function isGoogleSignInEnabled(
  env: GoogleCredentials,
): env is GoogleCredentials & { AUTH_GOOGLE_ID: string; AUTH_GOOGLE_SECRET: string } {
  return Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET)
}
```

- [ ] **Step 4: Run the predicate test to verify it passes**

Run: `pnpm test -- tests/auth/google-enabled.test.ts`
Expected: PASS, 2 tests.

- [ ] **Step 5: Extend the env test**

Append inside the `describe("parseEnv")` block of `tests/env.test.ts`:

```ts
  it("accepts Google credentials and leaves them optional", () => {
    expect(parseEnv(valid).AUTH_GOOGLE_ID).toBeUndefined()
    expect(parseEnv({ ...valid, AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "secret" }))
      .toMatchObject({ AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "secret" })
  })
```

- [ ] **Step 6: Run the full suite**

Run: `pnpm test`
Expected: all tests pass (previous baseline was 241 passing across 48 files; the count rises by 3).

- [ ] **Step 7: Commit**

```bash
git add lib/env.ts lib/auth/google-enabled.ts tests/auth/google-enabled.test.ts tests/env.test.ts
git commit -m "feat: add optional Google sign-in configuration gate"
```

---

### Task 2: Register the Google provider in Auth.js

**Files:**
- Modify: `auth.ts`

**Interfaces:**
- Consumes: `isGoogleSignInEnabled` from Task 1; `env.AUTH_GOOGLE_ID`, `env.AUTH_GOOGLE_SECRET` (narrowed by the predicate).
- Produces: a `google` Auth.js provider id, used by Task 3's `signIn("google", ...)`.

There is no unit test for `auth.ts` (NextAuth initialization needs the full environment). Verification is typecheck, the existing suite, and the manual check at the end of this task.

- [ ] **Step 1: Add the import**

In `auth.ts`, add below the Resend import:

```ts
import Google from "next-auth/providers/google"
import { isGoogleSignInEnabled } from "@/lib/auth/google-enabled"
```

- [ ] **Step 2: Register the provider conditionally**

In the `providers` array, after the Resend provider block, add:

```ts
    ...(isGoogleSignInEnabled(env)
      ? [
          Google({
            clientId: env.AUTH_GOOGLE_ID,
            clientSecret: env.AUTH_GOOGLE_SECRET,
            // Google returns verified emails only, so linking an invited account by email is safe.
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
```

- [ ] **Step 3: Typecheck**

Run: `pnpm typecheck`
Expected: no errors. If the `providers` array type complains about the spread, the fix is to keep the spread and not to widen `clientId` to `string | undefined`.

- [ ] **Step 4: Run the full suite**

Run: `pnpm test`
Expected: all tests pass, same count as the end of Task 1.

- [ ] **Step 5: Manual check (needs real Google credentials; the executor cannot run this)**

Record in the ledger as `Task 2: manual check pending (operator)`. The operator confirms: (a) an already-provisioned email signs in with Google and reaches `/dashboard`; (b) an uninvited Google account is refused with the neutral notice.

- [ ] **Step 6: Commit**

```bash
git add auth.ts
git commit -m "feat: register Google provider when credentials are configured"
```

---

### Task 3: Server action for starting Google sign-in

**Files:**
- Modify: `app/auth/actions.ts`
- Test: `tests/auth/google-sign-in-action.test.ts`

**Interfaces:**
- Consumes: `signIn` from `@/auth` (Task 2 registers the `google` provider).
- Produces: `signInWithGoogle(): Promise<void>` exported from `app/auth/actions.ts`, used as a form action in Task 4.

- [ ] **Step 1: Write the failing test**

`tests/auth/google-sign-in-action.test.ts`:

```ts
import { expect, it, vi } from "vitest"

vi.mock("@/auth", () => ({
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

import { signInWithGoogle } from "@/app/auth/actions"
import { signIn } from "@/auth"

it("starts Google sign-in and returns to the dashboard", async () => {
  await signInWithGoogle()

  expect(signIn).toHaveBeenCalledWith("google", { redirectTo: "/dashboard" })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm test -- tests/auth/google-sign-in-action.test.ts`
Expected: FAIL, `signInWithGoogle` is not exported from `@/app/auth/actions` (a TypeError or undefined-function error).

- [ ] **Step 3: Implement the action**

Append to `app/auth/actions.ts`:

```ts
export async function signInWithGoogle(): Promise<void> {
  await signIn("google", { redirectTo: "/dashboard" })
}
```

Do not wrap this in try/catch. Auth.js sends OAuth failures back through `pages.error` (`/auth?error=...`), and the redirect thrown by `signIn` must propagate.

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm test -- tests/auth/google-sign-in-action.test.ts`
Expected: PASS, 1 test.

- [ ] **Step 5: Run the full suite and typecheck**

Run: `pnpm test && pnpm typecheck`
Expected: all tests pass; typecheck clean.

- [ ] **Step 6: Commit**

```bash
git add app/auth/actions.ts tests/auth/google-sign-in-action.test.ts
git commit -m "feat: add Google sign-in server action"
```

---

### Task 4: Google button, divider, and copy on the sign-in page

**Files:**
- Modify: `lib/i18n/dictionaries/en.ts`
- Modify: `lib/i18n/dictionaries/es.ts`
- Modify: `components/auth-form.tsx`
- Modify: `app/auth/page.tsx`
- Test: `tests/auth/google-copy.test.ts`

**Interfaces:**
- Consumes: `signInWithGoogle` from Task 3; `isGoogleSignInEnabled` from Task 1; `getEnv` from `@/lib/env`.
- Produces: `AuthForm` accepts a new required prop `googleEnabled: boolean`.

- [ ] **Step 1: Write the failing copy test**

`tests/auth/google-copy.test.ts`:

```ts
import { describe, expect, it } from "vitest"
import { en } from "@/lib/i18n/dictionaries/en"
import { es } from "@/lib/i18n/dictionaries/es"

describe("Google sign-in copy", () => {
  it("has the English button label and divider word", () => {
    expect(en.auth.google).toBe("Continue with Google")
    expect(en.auth.or).toBe("or")
  })

  it("has the Spanish button label and divider word", () => {
    expect(es.auth.google).toBe("Continuar con Google")
    expect(es.auth.or).toBe("o")
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm test -- tests/auth/google-copy.test.ts`
Expected: FAIL, `expected undefined to be "Continue with Google"`.

- [ ] **Step 3: Add the copy**

In `en.ts`, inside `auth: { ... }` after `send: "Send sign-in link",`, add:

```ts
    google: "Continue with Google",
    or: "or",
```

In `es.ts`, inside `auth: { ... }` after `send: "Enviar enlace de acceso",`, add:

```ts
    google: "Continuar con Google",
    or: "o",
```

- [ ] **Step 4: Run the copy test to verify it passes**

Run: `pnpm test -- tests/auth/google-copy.test.ts`
Expected: PASS, 2 tests.

- [ ] **Step 5: Render the button in `AuthForm`**

In `components/auth-form.tsx`:
- Import the action: `import { requestMagicLink, signInWithGoogle } from "@/app/auth/actions"`.
- Change the signature to `export function AuthForm({ notice, googleEnabled }: { notice: string | null; googleEnabled: boolean })`.
- Wrap the existing `<form action={formAction} ...>...</form>` and the new block in a fragment `<>...</>`. After the email form, add:

```tsx
      {googleEnabled ? (
        <>
          <div className="flex items-center gap-3 text-sm text-muted-foreground" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            {dictionary.auth.or}
            <span className="h-px flex-1 bg-border" />
          </div>
          <form action={signInWithGoogle}>
            <button
              className="inline-flex min-h-12 w-full items-center justify-center rounded-md border bg-background px-4 font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              type="submit"
            >
              {dictionary.auth.google}
            </button>
          </form>
        </>
      ) : null}
```

The button sits outside the email form, so the Google submit does not send the email field. Match the surrounding Tailwind classes; do not introduce new utilities beyond these.

- [ ] **Step 6: Pass the flag from the page**

In `app/auth/page.tsx`:
- Add imports: `import { isGoogleSignInEnabled } from "@/lib/auth/google-enabled"` and `import { getEnv } from "@/lib/env"`.
- Change the render to `<AuthForm notice={noticeKey ? dictionary.auth.notice[noticeKey] : null} googleEnabled={isGoogleSignInEnabled(getEnv())} />`.

- [ ] **Step 7: Typecheck, lint, and the full suite**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: typecheck and lint clean; all tests pass.

- [ ] **Step 8: Manual check (operator)**

With Google credentials set locally, `/auth` shows the divider and "Continue with Google" below the email form. With credentials unset, the page is identical to before. Record as `Task 4: manual check pending (operator)` unless the executor can run the dev server to confirm the unset case.

- [ ] **Step 9: Commit**

```bash
git add lib/i18n/dictionaries/en.ts lib/i18n/dictionaries/es.ts components/auth-form.tsx app/auth/page.tsx tests/auth/google-copy.test.ts
git commit -m "feat: show Google sign-in button on the sign-in page"
```

---

### Task 5: Setup documentation

**Files:**
- Modify: `.env.example`
- Modify: `README.md`

**Interfaces:**
- Consumes: the variable names from Task 1 and the redirect URI from Global Constraints.
- Produces: none (documentation only).

No automated test; verification is the grep in Step 3 and the documented values matching the code.

- [ ] **Step 1: Add the variables to `.env.example`**

After the `# CRON_SECRET=...` line, add:

```
# Optional: enables "Continue with Google" on /auth. Set both or neither.
# AUTH_GOOGLE_ID=
# AUTH_GOOGLE_SECRET=
```

- [ ] **Step 2: Add a setup section to `README.md`**

Locate `### 3. Resend` (around line 196). Insert before `### 4. Provision the first resident` a new section:

```markdown
### 3a. Google sign-in (optional)

Google sign-in needs no domain, so it works for a pilot before a sending domain is verified.

1. In Google Cloud Console, create a project and configure the OAuth consent screen. Use the `/privacy` URL as the privacy policy link and keep the app in **Testing**.
2. Add each tester's Google account as a test user (up to 100).
3. Create an OAuth client ID of type **Web application** with the authorized redirect URI `https://<your-production-url>/api/auth/callback/google`.
4. Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` in Vercel, then redeploy.

Preview deployment URLs change on each deploy, so Google sign-in only works on the production URL unless you add each preview URL as a redirect URI. Testers must sign in with the same address you invited.
```

- [ ] **Step 3: Verify the documented names match the code**

Run: `grep -n "AUTH_GOOGLE_ID\|AUTH_GOOGLE_SECRET" .env.example README.md lib/env.ts`
Expected: the names appear in `.env.example`, `README.md`, and `lib/env.ts` with identical spelling.

- [ ] **Step 4: Add the troubleshooting row**

In the README troubleshooting table (`### Troubleshooting`), add a row:

```markdown
| Google sign-in shows an error page with `redirect_uri_mismatch` | The authorized redirect URI in Google Cloud does not match `<APP_URL>/api/auth/callback/google` exactly. Add the URL the resident is using. |
```

- [ ] **Step 5: Run the full suite**

Run: `pnpm test`
Expected: all tests pass (docs do not affect tests).

- [ ] **Step 6: Commit**

```bash
git add .env.example README.md
git commit -m "docs: document optional Google sign-in setup"
```

---

## Done criteria

- `pnpm test`, `pnpm typecheck`, and `pnpm lint` all pass on `feat/google-sign-in`.
- The manual checks in Tasks 2 and 4 are recorded in the ledger as pending operator checks, not as passed.
- Final whole-branch review runs as specified by executing-plans, then superpowers:finishing-a-development-branch.
