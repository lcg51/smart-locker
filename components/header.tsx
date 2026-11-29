import { Activity, LogOut, Settings } from "lucide-react"
import Link from "next/link"
import { BrandMark } from "@/components/brand-mark"
import { Button } from "@/components/ui/button"
import { SignOutButton } from "@/components/sign-out-button"
import { getDictionary, getLocale } from "@/lib/i18n/server"

export async function Header() {
  const dictionary = getDictionary(await getLocale())

  return (
    <header className="border-b bg-card">
      <div className="container mx-auto flex min-h-16 items-center justify-between gap-4 px-4 py-3">
        <Link className="flex min-h-11 items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" href="/dashboard">
          <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BrandMark className="size-6" />
          </span>
          <span>
            <span className="block text-base font-semibold leading-tight">{dictionary.common.appName}</span>
            <span className="block text-xs text-muted-foreground">{dictionary.common.apartmentAccess}</span>
          </span>
        </Link>

        <nav aria-label={dictionary.common.account} className="flex items-center gap-1">
          <Button aria-label={dictionary.common.activity} className="size-11" variant="ghost" size="icon" asChild>
            <Link href="/dashboard/activity">
              <Activity aria-hidden="true" className="size-5" />
            </Link>
          </Button>
          <Button aria-label={dictionary.common.settings} className="size-11" variant="ghost" size="icon" asChild>
            <Link href="/dashboard/settings">
              <Settings aria-hidden="true" className="size-5" />
            </Link>
          </Button>
          <SignOutButton ariaLabel={dictionary.common.signOut} className="size-11" size="icon">
            <LogOut aria-hidden="true" className="size-5" />
          </SignOutButton>
        </nav>
      </div>
    </header>
  )
}
