import { MailCheck } from "lucide-react"
import { LoginCodeForm } from "@/components/login-code-form"
import { redirectIfSignedIn } from "@/lib/auth/session"
import { getDictionary, getLocale } from "@/lib/i18n/server"

export default async function CheckEmailPage() {
  await redirectIfSignedIn()
  const dictionary = getDictionary(await getLocale())

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <section aria-labelledby="check-email-title" className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm sm:p-10">
        <MailCheck aria-hidden="true" className="mx-auto mb-5 size-12 text-primary" />
        <h1 id="check-email-title" className="text-2xl font-semibold tracking-tight">
          {dictionary.auth.checkEmailTitle}
        </h1>
        <p className="mt-3 text-muted-foreground">{dictionary.auth.checkEmailBody}</p>
        <div className="mt-8 border-t pt-8 text-left">
          <LoginCodeForm />
        </div>
      </section>
    </main>
  )
}
