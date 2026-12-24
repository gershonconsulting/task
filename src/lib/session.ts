import type { SessionOptions } from 'iron-session'
import { readEnv } from '@/lib/site'

export interface SessionData {
  user?: {
    id: string
    name: string
    email: string
    role: 'admin' | 'team' | 'client'
    projectId?: string
    mustChangePassword?: boolean
    picture?: string
    /** E-mail of the LinkedIn account used to sign in. */
    liEmail?: string
  }
}

/** iron-session refuses anything shorter. */
const MIN_SECRET_LENGTH = 32

/**
 * The key session cookies are sealed with. Fails closed: when SESSION_SECRET is
 * missing or too short, every call gets a new random key, so no cookie (forged,
 * old or new) can ever be opened and nobody is signed in. It does not throw, so
 * the build, /login and sign-out keep working; /api/auth/linkedin/health shows
 * `sessionSecretConfigured: false`.
 */
function sessionPassword(): string {
  const secret = readEnv('SESSION_SECRET')
  if (secret && secret.length >= MIN_SECRET_LENGTH) return secret
  console.error('[session] SESSION_SECRET is missing or shorter than 32 characters: no session is accepted')
  return crypto.randomUUID() + crypto.randomUUID()
}

export function getSessionOptions(): SessionOptions {
  return {
    password: sessionPassword(),
    cookieName: 'gershon-task-session',
    cookieOptions: {
      secure: true,
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    },
  }
}
