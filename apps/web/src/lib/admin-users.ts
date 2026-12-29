// Data for the admin user monitor.
//
// The API has no admin endpoint yet, so this file generates sample users. The shapes
// follow the API's Drizzle tables (user, session, transactions), so a future
// GET /api/admin/users can return MonitorSnapshot as JSON and only getUserMonitor()
// needs to change.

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

export type MonitoredUser = {
  id: string
  name: string
  email: string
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
