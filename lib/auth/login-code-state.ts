export type LoginCodeState = {
  error: string | null
  at: number
  href: string | null
}

export const initialLoginCodeState: LoginCodeState = { error: null, at: 0, href: null }
