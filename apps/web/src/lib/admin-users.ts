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
  // TODO(api): replace with
  //   const res = await fetch('/api/admin/users')
  //   if (!res.ok) throw new Error('Could not load users')
  //   return res.json()
  return makeSampleSnapshot(new Date())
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

const FIRST = [
  'Maria', 'Juan', 'Angelica', 'Paolo', 'Kristine', 'Mark', 'Joanna', 'Carlo', 'Bea',
  'Rafael', 'Camille', 'Miguel', 'Trisha', 'Jerome', 'Patricia', 'Enzo', 'Liza', 'Ramon',
  'Nicole', 'Gabriel', 'Aileen', 'Vincent', 'Hazel', 'Dennis', 'Ma. Teresa', 'Jose',
]
const LAST = [
  'Santos', 'Reyes', 'Cruz', 'Bautista', 'Garcia', 'Mendoza', 'Villanueva', 'dela Cruz',
  'Ramos', 'Aquino', 'Castillo', 'Navarro', 'Flores', 'Domingo', 'Pascual', 'Lim',
  'Tan', 'Soriano', 'Manalo', 'Ocampo',
]
const AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Linux; Android 16; SM-A566E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Safari/605.1.15',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
  'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0',
]
const NETS = ['203.0.113', '198.51.100', '192.0.2']

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeSampleSnapshot(now: Date): MonitorSnapshot {
  const rand = seeded(20261229)
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)]
  const at = (ms: number) => new Date(ms).toISOString()
  const nowMs = now.getTime()
  const users: MonitoredUser[] = []
  const taken = new Set<string>()

  for (let i = 0; i < 64; i++) {
    let first = pick(FIRST)
    let last = pick(LAST)
    while (taken.has(`${first} ${last}`)) {
      first = pick(FIRST)
      last = pick(LAST)
    }
    taken.add(`${first} ${last}`)
    const name = `${first} ${last}`
    const handle = `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, '')

    // Sign-ups lean recent: the app is growing.
    const joinedDaysAgo = 120 * (1 - Math.sqrt(rand()))
    const joined = nowMs - joinedDaysAgo * DAY - rand() * DAY

    // How engaged this person is decides when we last saw them.
    const roll = rand()
    const lastSeenDaysAgo =
      roll < 0.4 ? rand() * 3 : roll < 0.58 ? 3 + rand() * 5 : roll < 0.76 ? 8 + rand() * 22 : 31 + rand() * 60
    const lastSeen = Math.max(joined + 60_000, nowMs - lastSeenDaysAgo * DAY)

    const ua = pick(AGENTS)
    const net = pick(NETS)
    const sessionCount = 1 + Math.floor(rand() * 4)
    const sessions: MonitoredSession[] = []
    for (let s = 0; s < sessionCount; s++) {
      // First session at sign-up (Better Auth signs new users in), the rest in between.
      const created = s === 0 ? joined : joined + rand() * (lastSeen - joined)
      const updated = s === sessionCount - 1 ? lastSeen : created + rand() * Math.min(DAY, lastSeen - created)
      sessions.push({
        id: `ses_${i}_${s}`,
        createdAt: at(created),
        updatedAt: at(Math.max(created, updated)),
        expiresAt: at(Math.max(created, updated) + 7 * DAY),
        ipAddress: `${rand() < 0.8 ? net : pick(NETS)}.${10 + Math.floor(rand() * 240)}`,
        userAgent: rand() < 0.75 ? ua : pick(AGENTS),
      })
    }

    const entryCount = roll < 0.76 ? Math.floor(rand() * (roll < 0.4 ? 180 : 40)) : Math.floor(rand() * 4)
    users.push({
      id: `usr_${(i + 1).toString(36).padStart(4, '0')}`,
      name,
      email: `${handle}${rand() < 0.3 ? Math.floor(rand() * 90 + 10) : ''}@example.com`,
      emailVerified: rand() < 0.9,
      createdAt: at(joined),
      sessions,
      entryCount,
      lastEntryAt: entryCount > 0 ? at(lastSeen - rand() * Math.min(DAY, lastSeen - joined)) : null,
    })
  }

  // Two accounts worth a look, so that panel has something real to show.
  const busy = users[3]
  busy.sessions = Array.from({ length: 5 }, (_, s): MonitoredSession => {
    const created = nowMs - (s * 4 + 1) * 3_600_000
    return {
      id: `ses_busy_${s}`,
      createdAt: at(created),
      updatedAt: at(created + 600_000),
      expiresAt: at(created + 7 * DAY),
      ipAddress: `${NETS[s % 3]}.${40 + s * 17}`,
      userAgent: AGENTS[s % AGENTS.length],
    }
  }).concat(busy.sessions)
  users[9].emailVerified = false
  users[9].createdAt = at(nowMs - 40 * DAY)
  users[9].sessions[0].createdAt = users[9].createdAt

  for (const u of users) u.sessions.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return { generatedAt: now.toISOString(), users, isSample: true }
}
