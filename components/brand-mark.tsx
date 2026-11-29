import { cn } from "@/lib/utils"

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={cn("shrink-0", className)}
      fill="none"
      viewBox="0 0 256 256"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M40 120L128 40L216 120" stroke="currentColor" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M64 116V216H120" stroke="currentColor" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M192 116V140" stroke="currentColor" strokeWidth="12" strokeLinecap="round" />
      <circle cx="112" cy="168" r="18" stroke="currentColor" strokeWidth="11" />
      <path d="M130 168H200V184" stroke="currentColor" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M170 168V180" stroke="currentColor" strokeWidth="11" strokeLinecap="round" />
    </svg>
  )
}
