// Data for the admin user monitor, and the calls that change users.
//
// Endpoints (all under the admin router, which requires an admin session):
//   GET    /api/admin/users        -> MonitorSnapshot
//   POST   /api/admin/users        body NewUserInput  -> create (409 if the email is taken)
//   PATCH  /api/admin/users/:id    body UserChanges   -> update only the fields sent
//   DELETE /api/admin/users/:id                       -> delete (sessions and entries cascade)
// Errors may return JSON { message } or { error }; that text is shown to the admin.

export type MonitoredSession = {
  id: string
  /** When the user signed in (Better Auth creates one session per sign-in). */
  createdAt: string
  /** Last time Better Auth refreshed the session, roughly the last visit. */
  updatedAt: string
  expiresAt: string
  ipAddress: string | null
  userAgent: string | null
}

export type UserRole = 'user' | 'admin'

export type MonitoredUser = {
  id: string
  name: string
  email: string
  /** Optional until GET /api/admin/users selects it; missing is shown as unknown. */
  role?: UserRole
  emailVerified: boolean
  createdAt: string
  /** Newest first. */
  sessions: MonitoredSession[]
  entryCount: number
  lastEntryAt: string | null
}

export type MonitorSnapshot = {
  generatedAt: string
  users: MonitoredUser[]
  isSample: boolean
}

export async function getUserMonitor(): Promise<MonitorSnapshot> {
  const res = await fetch('/api/admin/users')
  if (!res.ok) throw new Error ("Couldn't Load Users")
  return res.json()
}

// ---------------------------------------------------------------------------
// Create, edit, delete

export type NewUserInput = { name: string; email: string; password: string; role: UserRole }
export type UserChanges = Partial<Pick<NewUserInput, 'name' | 'email' | 'role'>>

/** status is the HTTP status, or 0 when the server couldn't be reached. */
export class AdminApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function send(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown) {
  let res: Response
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new AdminApiError("Couldn't reach the server. Try again in a moment.", 0)
  }
  if (!res.ok) throw new AdminApiError(await errorText(res), res.status)
}

async function errorText(res: Response) {
  try {
    const body = await res.json()
    if (typeof body?.message === 'string' && body.message) return body.message
    if (typeof body?.error === 'string' && body.error) return body.error
  } catch {
    // Not JSON (Hono's default 404 is plain text); fall through.
  }
  if (res.status === 404) return "The server doesn't know this user or this action (404)."
  if (res.status === 401 || res.status === 403) return 'Your admin session has ended. Sign in again.'
  return `The server couldn't do that (HTTP ${res.status}).`
}

const userPath = (id: string) => `/api/admin/users/${encodeURIComponent(id)}`

export const createUser = (input: NewUserInput) => send('/api/admin/users', 'POST', input)
export const updateUser = (id: string, changes: UserChanges) => send(userPath(id), 'PATCH', changes)
export const deleteUser = (id: string) => send(userPath(id), 'DELETE')

// ---------------------------------------------------------------------------
// Derived values used by the page

export type UserStatus = 'active' | 'quiet' | 'dormant'

const DAY = 86_400_000

export function lastActiveAt(user: MonitoredUser): string {
  let latest = user.createdAt
  for (const s of user.sessions) if (s.updatedAt > latest) latest = s.updatedAt
  if (user.lastEntryAt && user.lastEntryAt > latest) latest = user.lastEntryAt
  return latest
}

/** Active: seen in the last 7 days. Quiet: 8 to 30 days. Dormant: over 30 days. */
export function userStatus(user: MonitoredUser, now: Date): UserStatus {
  const days = (now.getTime() - new Date(lastActiveAt(user)).getTime()) / DAY
  if (days <= 7) return 'active'
  if (days <= 30) return 'quiet'
  return 'dormant'
}

export function liveSessions(user: MonitoredUser, now: Date): MonitoredSession[] {
  const t = now.toISOString()
  return user.sessions.filter(s => s.expiresAt > t)
}

export function isNew(user: MonitoredUser, now: Date): boolean {
  return now.getTime() - new Date(user.createdAt).getTime() <= 7 * DAY
}

/** Reasons an account is worth a look. Empty when nothing stands out. */
export function attentionReasons(user: MonitoredUser, now: Date): string[] {
  const reasons: string[] = []
  const live = liveSessions(user, now)
  if (live.length >= 5) reasons.push(`${live.length} sessions open at once`)

  const dayAgo = new Date(now.getTime() - DAY).toISOString()
  const recentIps = new Set(
    user.sessions.filter(s => s.createdAt > dayAgo && s.ipAddress).map(s => s.ipAddress),
  )
  if (recentIps.size >= 3) reasons.push(`Signed in from ${recentIps.size} networks in 24 hours`)

  const ageDays = (now.getTime() - new Date(user.createdAt).getTime()) / DAY
  if (!user.emailVerified && ageDays > 14) {
    reasons.push(`Email unverified for ${Math.floor(ageDays)} days`)
  }
  return reasons
}

/** "Chrome on Windows". Good enough for a monitor; not a full UA parser. */
export function describeDevice(userAgent: string | null): string {
  if (!userAgent) return 'Unknown device'
  const ua = userAgent
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Firefox\//.test(ua)
      ? 'Firefox'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser'
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Mac OS X/.test(ua)
            ? 'Mac'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'unknown OS'
  return `${browser} on ${os}`
}

// ---------------------------------------------------------------------------
// Sample data. Deterministic (seeded), positioned relative to `now` so the page
// always looks current. Emails use example.com and IPs use documentation ranges.
