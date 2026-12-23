// The email account to connect to. It comes from .env, and stays on this machine.

export interface Account {
  user: string
  password: string
  imapHost: string
  imapPort: number
  smtpHost: string
  smtpPort: number
  secure: boolean
}

/** Reads the account from the environment, or undefined when EMAIL_USER is not set. */
export function accountFromEnv(env = process.env): Account | undefined {
  if (!env.EMAIL_USER) return undefined
  const need = (name: string) => {
    const value = env[name]
    if (!value) throw new Error(`EMAIL_USER is set, so ${name} is needed too. See .env.example.`)
    return value
  }
  return {
    user: env.EMAIL_USER,
    password: need('EMAIL_PASSWORD'),
    imapHost: need('IMAP_HOST'),
    imapPort: Number(env.IMAP_PORT ?? 993),
    smtpHost: need('SMTP_HOST'),
    smtpPort: Number(env.SMTP_PORT ?? 465),
    secure: true,
  }
}
