import { useRef, useState } from 'react'
import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { toast } from 'sonner'
import { Pencil, Trash2, X } from 'lucide-react'
import { Button } from '@mypocket/ui/components/button'
import { authClient } from '@/lib/auth-client'
import { CreateUserDialog, DeleteUserDialog, EditUserDialog } from '@/components/admin-user-dialogs'
import {
  attentionReasons,
  describeDevice,
  getUserMonitor,
  isNew,
  lastActiveAt,
  liveSessions,
  userStatus,
  type MonitoredUser,
  type UserStatus,
} from '@/lib/admin-users'

export const Route = createFileRoute('/admin/')({
  beforeLoad: async ({ preload }) => {
    const { data } = await authClient.getSession()
     if (!data) {
      if (!preload) toast.error('Please sign in to view the admin page.', { id: 'auth-required' })
      throw redirect({ to: '/' })
    }
     if (data.user.role !== 'admin') {
      if (!preload) toast.error('Only admins can view that page.', { id: 'admin-only' })
      throw redirect({ to: '/dashboard' })
    }
    return { meId: data.user.id }
  },
  loader: () => getUserMonitor(),
  gcTime: 0,
  component: AdminPage,
})

const DAY = 86_400_000
const PAGE_SIZE = 25

const count = new Intl.NumberFormat('en-PH')
const pct = new Intl.NumberFormat('en-PH', { style: 'percent', maximumFractionDigits: 0 })
const dayFmt = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' })
const dateFmt = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
const stampFmt = new Intl.DateTimeFormat('en-PH', { dateStyle: 'long', timeStyle: 'short' })
const fullFmt = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short' })
const rel = new Intl.RelativeTimeFormat('en-PH', { numeric: 'auto' })

function ago(iso: string, now: Date) {
  const mins = Math.round((new Date(iso).getTime() - now.getTime()) / 60_000)
  if (Math.abs(mins) < 1) return 'just now'
  if (Math.abs(mins) < 60) return rel.format(mins, 'minute')
  const hours = Math.round(mins / 60)
  if (Math.abs(hours) < 24) return rel.format(hours, 'hour')
  const days = Math.round(hours / 24)
  if (Math.abs(days) < 30) return rel.format(days, 'day')
  return dateFmt.format(new Date(iso))
}

type Filter = 'all' | UserStatus | 'new' | 'unverified' | 'attention'
type Sort = 'seen' | 'joined' | 'entries' | 'name'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'quiet', label: 'Quiet' },
  { value: 'dormant', label: 'Dormant' },
  { value: 'new', label: 'New this week' },
  { value: 'unverified', label: 'Unverified' },
  { value: 'attention', label: 'Needs a look' },
]

type Row = {
  user: MonitoredUser
  status: UserStatus
  seen: string
  live: number
  reasons: string[]
  isNew: boolean
}

function AdminPage() {
  const router = useRouter()
  const snapshot = Route.useLoaderData()
  const { meId } = Route.useRouteContext()
  const now = new Date(snapshot.generatedAt)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('seen')
  const [shown, setShown] = useState(PAGE_SIZE)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [editing, setEditing] = useState<MonitoredUser | null>(null)
  const [deleting, setDeleting] = useState<MonitoredUser | null>(null)
  const sideColumn = useRef<HTMLElement>(null)

  const rows: Row[] = snapshot.users.map(user => ({
    user,
    status: userStatus(user, now),
    seen: lastActiveAt(user),
    live: liveSessions(user, now).length,
    reasons: attentionReasons(user, now),
    isNew: isNew(user, now),
  }))

  const total = rows.length
  const active = rows.filter(r => r.status === 'active').length
  const newThisWeek = rows.filter(r => r.isNew).length
  const seenToday = rows.filter(r => now.getTime() - new Date(r.seen).getTime() <= DAY).length
  const liveTotal = rows.reduce((s, r) => s + r.live, 0)
  const verified = rows.filter(r => r.user.emailVerified).length
  const withEntries = rows.filter(r => r.user.entryCount > 0).length
  const attention = rows.filter(r => r.reasons.length > 0)

  const signUps = perDay(snapshot.users.map(u => u.createdAt), now)
  const signIns = perDay(snapshot.users.flatMap(u => u.sessions.map(s => s.createdAt)), now)

  const needle = query.trim().toLowerCase()
  const visible = rows
    .filter(r => matchesFilter(r, filter))
    .filter(r => !needle || r.user.name.toLowerCase().includes(needle) || r.user.email.toLowerCase().includes(needle))
    .sort((a, b) => {
      if (sort === 'joined') return b.user.createdAt.localeCompare(a.user.createdAt)
      if (sort === 'entries') return b.user.entryCount - a.user.entryCount
      if (sort === 'name') return a.user.name.localeCompare(b.user.name)
      return b.seen.localeCompare(a.seen)
    })

  const selected = rows.find(r => r.user.id === selectedId) ?? null

  // Below lg the side column sits under the list, so bring the details into view.
  function select(id: string) {
    setSelectedId(id)
    if (!window.matchMedia('(min-width: 64rem)').matches) {
      requestAnimationFrame(() => sideColumn.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    }
  }

  async function refresh() {
    setRefreshing(true)
    try {
      await router.invalidate()
    } catch {
      toast.error("Couldn't refresh the user list. Try again in a moment.")
    } finally {
      setRefreshing(false)
    }
  }

  function userCreated(name: string) {
    toast.success(`${name}'s account is ready.`)
    void refresh()
  }

  function userSaved(name: string) {
    setEditing(null)
    toast.success(`${name} updated.`)
    void refresh()
  }

  function userDeleted(user: MonitoredUser) {
    setDeleting(null)
    if (selectedId === user.id) setSelectedId(null)
    toast(`${user.name}'s account was deleted.`)
    void refresh()
  }

  function changeFilter(next: Filter) {
    setFilter(next)
    setShown(PAGE_SIZE)
  }

  return (
    <div className="min-h-svh">
      <header className="border-b-4 border-aqua bg-brand text-brand-foreground">
        <div className="mx-auto flex max-w-6xl items-baseline justify-between px-5 py-3 text-sm">
          <span>
            <span className="font-heading text-xl italic">MyPocket</span>
            <span className="ml-3 text-xs tracking-wide uppercase opacity-75">Admin</span>
          </span>
          <Link to="/dashboard" className="underline decoration-1 underline-offset-4 hover:decoration-2">
            My passbook
          </Link>
        </div>
      </header>

      {snapshot.isSample && (
        <p className="border-b bg-muted px-5 py-2 text-center text-xs text-muted-foreground">
          Sample data. The API doesn't serve user records yet, so these {total} accounts are made up.
        </p>
      )}

      <main className="mx-auto max-w-6xl px-5 pt-8 pb-20 sm:pt-10">
        <section>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">
              Accounts as of {stampFmt.format(now)}
            </p>
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              className="cursor-pointer text-sm text-brand underline decoration-1 underline-offset-4 hover:decoration-2 disabled:cursor-wait disabled:opacity-60"
            >
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
          <p className="mt-2 font-heading text-5xl leading-none tracking-tight sm:text-7xl">
            {count.format(total)} <span className="text-2xl sm:text-3xl">users</span>
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {newThisWeek === 0
              ? 'Nobody new signed up this week.'
              : `${newThisWeek} signed up in the last 7 days.`}
          </p>

          <dl className="mt-8 grid grid-cols-2 border-t-[3px] border-double border-foreground text-sm sm:grid-cols-3 lg:grid-cols-5">
            <Figure label="Active this week" value={count.format(active)} note={`${share(active, total)} of users`} />
            <Figure label="Seen today" value={count.format(seenToday)} note="in the last 24 hours" />
            <Figure label="Open sessions" value={count.format(liveTotal)} note="not yet expired" />
            <Figure label="Verified email" value={share(verified, total)} note={`${verified} of ${total}`} />
            <Figure label="Logged an entry" value={share(withEntries, total)} note={`${total - withEntries} haven't yet`} />
          </dl>
        </section>

        <section aria-label="Daily activity" className="mt-10 grid gap-x-10 gap-y-10 sm:mt-14 md:grid-cols-2">
          <DailyBars title="Sign-ups per day" noun="sign-up" days={signUps} />
          <DailyBars title="Sign-ins per day" noun="sign-in" days={signIns} />
        </section>

        <div className="mt-10 grid gap-x-10 gap-y-10 sm:mt-14 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <section className="min-w-0">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl">Users</h2>
                <p className="text-xs text-muted-foreground">
                  {visible.length === total ? `${total} accounts` : `${visible.length} of ${total} accounts`}
                  {' · '}select one to edit or delete it
                </p>
              </div>
              <CreateUserDialog onCreated={userCreated} />
            </div>

            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex-1 text-xs tracking-wide text-muted-foreground uppercase">
                Search
                <input
                  type="search"
                  value={query}
                  onChange={e => {
                    setQuery(e.target.value)
                    setShown(PAGE_SIZE)
                  }}
                  placeholder="Name or email"
                  className="mt-1 block h-10 w-full border border-foreground/40 bg-transparent px-3 text-sm tracking-normal text-foreground normal-case outline-none focus-visible:border-foreground"
                />
              </label>
              <label className="text-xs tracking-wide text-muted-foreground uppercase">
                Sort by
                <select
                  value={sort}
                  onChange={e => setSort(e.target.value as Sort)}
                  className="mt-1 block h-10 w-full border border-foreground/40 bg-background px-2 text-sm tracking-normal text-foreground normal-case outline-none focus-visible:border-foreground sm:w-44"
                >
                  <option value="seen">Last seen</option>
                  <option value="joined">Newest sign-up</option>
                  <option value="entries">Most entries</option>
                  <option value="name">Name</option>
                </select>
              </label>
            </div>

            <div role="group" aria-label="Show" className="mb-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
              {FILTERS.map(f => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={filter === f.value}
                  onClick={() => changeFilter(f.value)}
                  className={`cursor-pointer underline-offset-4 ${
                    filter === f.value
                      ? 'font-medium text-foreground underline decoration-2'
                      : 'text-muted-foreground hover:text-foreground hover:underline'
                  }`}
                >
                  {f.label}
                  {f.value === 'attention' && attention.length > 0 && (
                    <span className="text-oxblood"> ({attention.length})</span>
                  )}
                </button>
              ))}
            </div>

            {visible.length === 0 ? (
              <div className="border-y-[3px] border-double border-foreground py-10">
                <p className="font-heading text-xl">No accounts match.</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {needle ? `Nothing for "${query.trim()}" under this filter. ` : ''}
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('')
                      changeFilter('all')
                    }}
                    className="cursor-pointer text-brand underline underline-offset-4"
                  >
                    Clear search and filters
                  </button>
                </p>
              </div>
            ) : (
              <>
                <UserList rows={visible.slice(0, shown)} now={now} selectedId={selectedId} onSelect={select} />
                <UserTable rows={visible.slice(0, shown)} now={now} selectedId={selectedId} onSelect={select} />
                {visible.length > shown && (
                  <button
                    type="button"
                    onClick={() => setShown(n => n + PAGE_SIZE)}
                    className="mt-4 h-10 w-full cursor-pointer border border-foreground/40 text-sm hover:border-foreground hover:bg-muted"
                  >
                    Show {Math.min(PAGE_SIZE, visible.length - shown)} more of {visible.length - shown} remaining
                  </button>
                )}
              </>
            )}
          </section>

          <aside ref={sideColumn} className="min-w-0 scroll-mt-4 lg:sticky lg:top-6 lg:self-start">
            {selected ? (
              <UserDetail
                row={selected}
                now={now}
                isSelf={selected.user.id === meId}
                onEdit={() => setEditing(selected.user)}
                onDelete={() => setDeleting(selected.user)}
                onClose={() => setSelectedId(null)}
              />
            ) : (
              <>
                <AttentionList rows={attention} onSelect={select} />
                <RecentSignIns users={snapshot.users} now={now} onSelect={select} />
              </>
            )}
          </aside>
        </div>
      </main>

      <EditUserDialog
        user={editing}
        isSelf={editing?.id === meId}
        onSaved={userSaved}
        onClose={() => setEditing(null)}
      />
      <DeleteUserDialog user={deleting} onDeleted={userDeleted} onClose={() => setDeleting(null)} />
    </div>
  )
}

function matchesFilter(r: Row, filter: Filter) {
  switch (filter) {
    case 'all':
      return true
    case 'new':
      return r.isNew
    case 'unverified':
      return !r.user.emailVerified
    case 'attention':
      return r.reasons.length > 0
    default:
      return r.status === filter
  }
}

function share(part: number, whole: number) {
  return whole === 0 ? '0%' : pct.format(part / whole)
}

function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="border-b py-3 pr-4">
      <dt className="text-xs tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-1 font-heading text-3xl leading-none">{value}</dd>
      <dd className="mt-1 text-xs text-muted-foreground">{note}</dd>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Daily bars: the last 30 local days, oldest on the left.

type DayCount = { date: Date; count: number }

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

function perDay(timestamps: string[], now: Date, days = 30): DayCount[] {
  const buckets = new Map<string, DayCount>()
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
    buckets.set(dayKey(date), { date, count: 0 })
  }
  for (const t of timestamps) {
    const bucket = buckets.get(dayKey(new Date(t)))
    if (bucket) bucket.count++
  }
  return [...buckets.values()]
}

function DailyBars({ title, noun, days }: { title: string; noun: string; days: DayCount[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...days.map(d => d.count))
  const sum = days.reduce((s, d) => s + d.count, 0)
  const point = hover === null ? null : days[hover]
  const plural = (n: number) => `${n} ${noun}${n === 1 ? '' : 's'}`

  return (
    <figure className="min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl">{title}</h2>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {point ? `${dayFmt.format(point.date)}: ${plural(point.count)}` : `${plural(sum)} in 30 days`}
        </p>
      </div>

      <div className="mt-3 flex gap-2">
        <div className="flex h-32 flex-col justify-between text-right text-[0.7rem] text-muted-foreground" aria-hidden>
          <span>{max}</span>
          <span>0</span>
        </div>
        <div
          className="relative flex h-32 flex-1 items-end gap-0.5 border-b border-foreground"
          onMouseLeave={() => setHover(null)}
          aria-hidden
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border" />
          {days.map((d, i) => (
            <div
              key={dayKey(d.date)}
              onMouseEnter={() => setHover(i)}
              className="flex h-full flex-1 items-end"
            >
              <div
                className={`w-full ${hover === i ? 'bg-aqua' : 'bg-brand'}`}
                style={{ height: d.count === 0 ? 0 : `max(2px, ${(d.count / max) * 100}%)` }}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-1 ml-6 flex justify-between text-[0.7rem] text-muted-foreground" aria-hidden>
        <span>{dayFmt.format(days[0].date)}</span>
        <span>Today</span>
      </div>

      <table className="sr-only">
        <caption>{title}, last 30 days</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Count</th>
          </tr>
        </thead>
        <tbody>
          {days.map(d => (
            <tr key={dayKey(d.date)}>
              <td>{dayFmt.format(d.date)}</td>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

// ---------------------------------------------------------------------------
// Users: stacked rows on phones, a ledger table from md up.

const STATUS_LABEL: Record<UserStatus, string> = { active: 'Active', quiet: 'Quiet', dormant: 'Dormant' }
const STATUS_MARK: Record<UserStatus, string> = {
  active: 'bg-aqua',
  quiet: 'bg-silver',
  dormant: 'border border-foreground/50',
}

function StatusMark({ status }: { status: UserStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden className={`inline-block size-2 ${STATUS_MARK[status]}`} />
      {STATUS_LABEL[status]}
    </span>
  )
}

type ListProps = { rows: Row[]; now: Date; selectedId: string | null; onSelect: (id: string) => void }

function UserList({ rows, now, selectedId, onSelect }: ListProps) {
  return (
    <ul className="border-t-[3px] border-double border-foreground text-sm md:hidden">
      {rows.map(r => (
        <li key={r.user.id} className={`border-b ${selectedId === r.user.id ? 'bg-muted' : ''}`}>
          <button type="button" onClick={() => onSelect(r.user.id)} className="block w-full cursor-pointer py-3 text-left">
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate font-medium">{r.user.name}</span>
              <span className="shrink-0 text-xs">
                <StatusMark status={r.status} />
              </span>
            </span>
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">{r.user.email}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              Seen {ago(r.seen, now)} · {r.user.entryCount} entries
              {r.reasons.length > 0 && <span className="text-oxblood"> · needs a look</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function UserTable({ rows, now, selectedId, onSelect }: ListProps) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full min-w-2xl border-collapse text-sm">
        <thead>
          <tr className="border-y-[3px] border-double border-foreground text-left text-xs tracking-wide uppercase">
            <th className="py-2 pr-4 font-medium">User</th>
            <th className="py-2 pr-4 font-medium">Joined</th>
            <th className="py-2 pr-4 font-medium">Last seen</th>
            <th className="py-2 pr-4 text-right font-medium">Sessions</th>
            <th className="py-2 pr-4 text-right font-medium">Entries</th>
            <th className="py-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr
              key={r.user.id}
              onClick={() => onSelect(r.user.id)}
              className={`cursor-pointer border-b hover:bg-muted ${selectedId === r.user.id ? 'bg-muted' : ''}`}
            >
              <td className="max-w-[18rem] py-2.5 pr-4">
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation()
                    onSelect(r.user.id)
                  }}
                  className="block max-w-full cursor-pointer truncate text-left font-medium hover:underline focus-visible:underline"
                >
                  {r.user.name}
                </button>
                <span className="block truncate text-xs text-muted-foreground">
                  {r.user.email}
                  {!r.user.emailVerified && <span className="text-oxblood"> · unverified</span>}
                </span>
              </td>
              <td className="py-2.5 pr-4 whitespace-nowrap text-muted-foreground">
                {dateFmt.format(new Date(r.user.createdAt))}
                {r.isNew && <span className="ml-1.5 text-xs text-brand">new</span>}
              </td>
              <td className="py-2.5 pr-4 whitespace-nowrap" title={fullFmt.format(new Date(r.seen))}>
                {ago(r.seen, now)}
              </td>
              <td className={`py-2.5 pr-4 text-right ${r.live >= 5 ? 'text-oxblood' : ''}`}>{r.live}</td>
              <td className="py-2.5 pr-4 text-right">{count.format(r.user.entryCount)}</td>
              <td className="py-2.5 whitespace-nowrap">
                <StatusMark status={r.status} />
                {r.reasons.length > 0 && (
                  <span className="ml-2 text-xs text-oxblood" title={r.reasons.join('. ')}>
                    look
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Side column

function AttentionList({ rows, onSelect }: { rows: Row[]; onSelect: (id: string) => void }) {
  return (
    <section>
      <h2 className="text-2xl">Needs a look</h2>
      <div className="mt-3 border-t-[3px] border-double border-foreground">
        {rows.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">
            Nothing unusual: no piled-up sessions, no sign-ins from many networks, no long-unverified emails.
          </p>
        ) : (
          <ul className="text-sm">
            {rows.map(r => (
              <li key={r.user.id} className="border-b">
                <button
                  type="button"
                  onClick={() => onSelect(r.user.id)}
                  className="-mx-2 block w-[calc(100%+1rem)] cursor-pointer px-2 py-3 text-left hover:bg-muted"
                >
                  <span className="block font-medium">{r.user.name}</span>
                  {r.reasons.map(reason => (
                    <span key={reason} className="block text-xs text-oxblood">
                      {reason}
                    </span>
                  ))}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

function RecentSignIns({
  users,
  now,
  onSelect,
}: {
  users: MonitoredUser[]
  now: Date
  onSelect: (id: string) => void
}) {
  const recent = users
    .flatMap(user => user.sessions.map(session => ({ user, session })))
    .sort((a, b) => b.session.createdAt.localeCompare(a.session.createdAt))
    .slice(0, 10)

  return (
    <section className="mt-10">
      <h2 className="text-2xl">Recent sign-ins</h2>
      <div className="mt-3 border-t-[3px] border-double border-foreground">
        {recent.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">No one has signed in yet.</p>
        ) : (
          <ol className="text-sm">
            {recent.map(({ user, session }) => (
              <li key={session.id} className="border-b">
                <button
                  type="button"
                  onClick={() => onSelect(user.id)}
                  className="-mx-2 block w-[calc(100%+1rem)] cursor-pointer px-2 py-2.5 text-left hover:bg-muted"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate">{user.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{ago(session.createdAt, now)}</span>
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {describeDevice(session.userAgent)} · {session.ipAddress ?? 'no IP'}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}

function UserDetail({
  row,
  now,
  isSelf,
  onEdit,
  onDelete,
  onClose,
}: {
  row: Row
  now: Date
  isSelf: boolean
  onEdit: () => void
  onDelete: () => void
  onClose: () => void
}) {
  const { user } = row
  const nowIso = now.toISOString()

  return (
    <section aria-label={`Details for ${user.name}`} className="border-t-4 border-t-brand pt-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-2xl">{user.name}</h2>
          <p className="truncate text-sm text-muted-foreground">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="-mr-2 flex size-9 shrink-0 cursor-pointer items-center justify-center hover:bg-muted"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" onClick={onEdit} className="h-9 px-4">
          <Pencil aria-hidden />
          Edit
        </Button>
        {isSelf ? (
          <span className="text-xs text-muted-foreground">This is you, so you can't delete it here.</span>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={onDelete}
            className="h-9 border-oxblood/50 px-4 text-oxblood hover:border-oxblood hover:bg-oxblood/10 hover:text-oxblood"
          >
            <Trash2 aria-hidden />
            Delete
          </Button>
        )}
      </div>

      {row.reasons.length > 0 && (
        <ul className="mt-3 border-l-2 border-oxblood pl-3 text-sm text-oxblood">
          {row.reasons.map(reason => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}

      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Status</dt>
        <dd className="text-right">
          <StatusMark status={row.status} />
        </dd>
        <dt className="text-muted-foreground">Role</dt>
        <dd className={`text-right ${user.role ? '' : 'text-muted-foreground'}`}>
          {user.role === 'admin' ? 'Admin' : user.role === 'user' ? 'User' : 'Not loaded'}
        </dd>
        <dt className="text-muted-foreground">Email</dt>
        <dd className={`text-right ${user.emailVerified ? '' : 'text-oxblood'}`}>
          {user.emailVerified ? 'Verified' : 'Not verified'}
        </dd>
        <dt className="text-muted-foreground">Joined</dt>
        <dd className="text-right">{dateFmt.format(new Date(user.createdAt))}</dd>
        <dt className="text-muted-foreground">Last seen</dt>
        <dd className="text-right" title={fullFmt.format(new Date(row.seen))}>
          {ago(row.seen, now)}
        </dd>
        <dt className="text-muted-foreground">Entries</dt>
        <dd className="text-right">{count.format(user.entryCount)}</dd>
        <dt className="text-muted-foreground">Last entry</dt>
        <dd className="text-right">{user.lastEntryAt ? ago(user.lastEntryAt, now) : 'None yet'}</dd>
        <dt className="text-muted-foreground">User ID</dt>
        <dd className="truncate text-right text-xs leading-5">{user.id}</dd>
      </dl>

      <h3 className="mt-6 text-lg">
        Sessions <span className="text-sm text-muted-foreground">({row.live} open)</span>
      </h3>
      <ol className="mt-2 border-t-[3px] border-double border-foreground text-sm">
        {user.sessions.map(s => {
          const open = s.expiresAt > nowIso
          return (
            <li key={s.id} className="border-b py-2.5">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate">{describeDevice(s.userAgent)}</span>
                <span className={`shrink-0 text-xs ${open ? 'text-brand' : 'text-muted-foreground'}`}>
                  {open ? 'Open' : 'Expired'}
                </span>
              </span>
              <span className="block text-xs text-muted-foreground">
                {s.ipAddress ?? 'no IP'} · signed in {ago(s.createdAt, now)}
              </span>
              <span className="block text-xs text-muted-foreground">
                Last used {ago(s.updatedAt, now)}
                {open && ` · expires ${ago(s.expiresAt, now)}`}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="mt-3 text-xs text-muted-foreground">
        Revoking single sessions or banning accounts isn't available yet.
      </p>
    </section>
  )
}
