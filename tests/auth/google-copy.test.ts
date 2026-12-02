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
