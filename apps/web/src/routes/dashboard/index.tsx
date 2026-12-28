import { useRef, useState } from 'react'
import { authClient } from '@/lib/auth-client'
import { EditEntryDialog, NewEntryDialog, type NewEntry } from '@/components/new-entry-dialog'
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { Button } from '@mypocket/ui/components/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@mypocket/ui/components/dialog'
import { ChevronDown, ChevronUp, PanelRightClose, PanelRightOpen } from 'lucide-react'

export const Route = createFileRoute('/dashboard/')({
  beforeLoad: async ({ preload }) => {
    const { data } = await authClient.getSession()
    if (!data) {
      if (!preload) toast.error('Please sign in to view your dashboard.', { id: 'auth-required' })
      throw redirect({ to: '/' })
    }
  },
  loader: async(): Promise<Transaction[]> =>{
    const res = await fetch('/api/transactions')
    if(!res.ok) throw new Error ('Could not Load your data')
    return res.json()
  },
  gcTime: 0,
  component: RouteComponent,
})

type Transaction = 
  {id: string
  amount: number
  type: 'Income' | 'Expense'
  note: string
  time: string}


// const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString()
// const sampleTransactions: Transaction[] = [
//   { id: 1, amount: 25000, type: 'Income', note: 'Salary', time: daysAgo(0) },
//   { id: 2, amount: 120, type: 'Expense', note: 'Fare', time: daysAgo(0) },
//   { id: 3, amount: 450, type: 'Expense', note: 'Lunch', time: daysAgo(1) },
//   { id: 4, amount: 1800, type: 'Expense', note: 'Groceries', time: daysAgo(2) },
//   { id: 5, amount: 3000, type: 'Income', note: 'Freelance', time: daysAgo(3) },
//   { id: 6, amount: 1500, type: 'Expense', note: 'Internet bill', time: daysAgo(4) },
// ]

const money = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })
const plain = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const dayFmt = new Intl.DateTimeFormat('en-PH', { month: 'short', day: '2-digit' })
const longDayFmt = new Intl.DateTimeFormat('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })

type PassbookLine = Transaction & { runningBalance: number }

function toPassbookLines(list: Transaction[]): PassbookLine[] {
  let running = 0
  return [...list]
    .sort((a, b) => a.time.localeCompare(b.time))
    .map(t => {
      running += t.type === 'Income' ? t.amount : -t.amount
      return { ...t, runningBalance: running }
    })
    .reverse()
}

function RouteComponent() {
  const navigate = useNavigate()
  const { data: session } = authClient.useSession()
  const loaded = Route.useLoaderData()
  const [transactions, setTransactions] = useState(()=>[...loaded].reverse())
  const [editing, setEditing] = useState<Transaction | null>(null)
  const passbookHeading = useRef<HTMLHeadingElement>(null)
  // A saved choice wins; otherwise open beside the passbook on wide screens, and
  // closed on phones, where it would only repeat the passbook below it.
  const [historyOpen, setHistoryOpen] = useState(() => {
    const saved = localStorage.getItem('history-open')
    return saved === null ? window.matchMedia('(min-width: 64rem)').matches : saved === 'true'
  })

  function toggleHistory() {
    setHistoryOpen(open => {
      localStorage.setItem('history-open', String(!open))
      return !open
    })
  }

  const income = transactions.filter(t => t.type === 'Income').reduce((s, t) => s + t.amount, 0)
  const expenses = transactions.filter(t => t.type === 'Expense').reduce((s, t) => s + t.amount, 0)
  const balance = income - expenses
  const lines = toPassbookLines(transactions)
  const firstName = session?.user.name?.split(' ')[0]

  async function addEntry(entry: NewEntry) {
    try{
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: {'Content-Type' : 'application/json'},
        body: JSON.stringify(entry),
      })
      if(!res.ok) throw new Error()
      const {id}: {id: string} = await res.json()
    setTransactions(list => [...list, {...entry, id}])
    toast.success(`${entry.note} added to your data`)
    } catch{
      toast.error(`${entry.note} wasn't saved. try again`)
    }
  }

 async function saveEdit(entry: NewEntry) {
    if (!editing) return
    const {id} = editing
    try{
      const res = await fetch (`/api/transactions/${id}`, {
        method: "PATCH",
        headers: {'Content-Type' : 'application/json'},
        body: JSON.stringify(entry),
      })

      if(!res.ok) throw new Error()
        setTransactions(list => list.map(t =>(t.id === id ? { ...entry, id } : t)))
        setEditing(null)
        toast.success(`${entry.note} updated.`)
    } catch {
      toast.error(`${entry.note} wasn't uploaded. Please try again.`)
    }
    // setTransactions(list => list.map(t => (t.id === editing.id ? { ...entry, id: t.id } : t)))
    // setEditing(null)
    // toast.success(`${entry.note} updated.`)
  }

  async function deleteEntry(entry: Transaction) {
    try{
      const res = await fetch(`/api/transactions/${entry.id}`, {method: 'DELETE'})
      if(!res.ok) throw new Error()
      setTransactions(list => list.filter(t => t.id !== entry.id))
      
      passbookHeading.current?.focus()
      toast(`${entry.note} deleted.`, {
        duration: 8000,
        action: { label: 'Undo ', onClick: () => addEntry(entry) }
      })
    }catch{}
  }

  async function signOut() {
    await authClient.signOut()
    await navigate({ to: '/' })
  }

  return (
    <div className="min-h-svh">
      <header className="border-b-4 border-aqua bg-brand text-brand-foreground">
        <div className="mx-auto flex max-w-6xl items-baseline justify-between px-5 py-3 text-sm">
          <span className="font-heading text-xl italic">MyPocket</span>
          <div className="flex items-baseline gap-4">
            <span className="hidden opacity-75 sm:inline">
              {session?.user.email}
            </span>
            <SignOutDialog onConfirm={signOut} />
          </div>
        </div>
      </header>

      <main
        className={`mx-auto grid max-w-6xl gap-x-10 gap-y-10 px-5 pt-8 pb-20 sm:gap-y-14 sm:pt-10 transition-[grid-template-columns] duration-300 ease-out motion-reduce:transition-none ${
          historyOpen ? 'lg:grid-cols-[minmax(0,1fr)_20rem]' : 'lg:grid-cols-[minmax(0,1fr)_2.5rem]'
        }`}
      >
        <div className="min-w-0">
        <BalanceHeadline
          name={firstName}
          balance={balance}
          income={income}
          expenses={expenses}
          entryCount={transactions.length}
        />

        <section className="mt-10 sm:mt-14">
          <div className="mb-3 flex items-end justify-between gap-4">
            <h2 ref={passbookHeading} tabIndex={-1} className="text-2xl outline-none">Passbook</h2>
            <NewEntryDialog onAdd={addEntry} />
          </div>

          {lines.length === 0 ? (
            <EmptyPassbook />
          ) : (
            <>
              <PassbookList
                lines={lines}
                onEdit={({ runningBalance: _, ...entry }) => setEditing(entry)}
                onDelete={({ runningBalance: _, ...entry }) => deleteEntry(entry)}
              />
              <PassbookTable
                lines={lines}
                onEdit={({ runningBalance: _, ...entry }) => setEditing(entry)}
                onDelete={({ runningBalance: _, ...entry }) => deleteEntry(entry)}
              />
            </>
          )}
        </section>
        </div>

        <TransactionHistory
          transactions={transactions}
          open={historyOpen}
          onToggle={toggleHistory}
          onSelect={setEditing}
        />

        <EditEntryDialog entry={editing} onSave={saveEdit} onClose={() => setEditing(null)} />
      </main>
    </div>
  )
}

function BalanceHeadline({
  name,
  balance,
  income,
  expenses,
  entryCount,
}: {
  name?: string
  balance: number
  income: number
  expenses: number
  entryCount: number
}) {
  const overdrawn = balance < 0
  const spentShare = income > 0 ? Math.min(expenses / income, 1) : expenses > 0 ? 1 : 0

  return (
    <section>
      <p className="text-xs tracking-wide text-muted-foreground uppercase">
        {name ? `${name}'s balance` : 'Balance'} as of {longDayFmt.format(new Date())}
      </p>
      <p
        className={`mt-2 font-heading text-5xl leading-none tracking-tight break-words sm:text-7xl ${
          overdrawn ? 'text-oxblood' : ''
        }`}
      >
        {money.format(balance)}
      </p>
      {overdrawn && (
        <p className="mt-2 text-sm text-oxblood">
          You've spent {money.format(-balance)} more than you've logged coming in.
        </p>
      )}

      <dl className="mt-8 grid max-w-xl grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
        <dt className="text-muted-foreground">In</dt>
        <dd className="text-right">{money.format(income)}</dd>
        <dt className="text-muted-foreground">Out</dt>
        <dd className="text-right text-oxblood">{money.format(expenses)}</dd>
      </dl>
      <div className="mt-4 max-w-xl">
        <div className="h-2 bg-foreground" aria-hidden>
          <div className="h-full bg-oxblood" style={{ width: `${spentShare * 100}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {income > 0
            ? `${(spentShare * 100).toFixed(1)}% of what came in has gone out, across ${entryCount} ${
                entryCount === 1 ? 'entry' : 'entries'
              }.`
            : 'No income logged yet, so there is nothing to measure spending against.'}
        </p>
      </div>
    </section>
  )
}

// Phones: one stacked row per entry instead of a six-column table that scrolls sideways.
function PassbookList({
  lines,
  onEdit,
  onDelete,
}: {
  lines: PassbookLine[]
  onEdit: (line: PassbookLine) => void
  onDelete: (line: PassbookLine) => void
}) {
  return (
    <ul className="border-t-[3px] border-double border-foreground text-sm md:hidden">
      {lines.map(line => {
        const isIncome = line.type === 'Income'
        return (
          <li key={line.id} className="border-b py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate">{line.note}</span>
              <span className={`shrink-0 font-medium ${isIncome ? '' : 'text-oxblood'}`}>
                {signed(isIncome ? line.amount : -line.amount)}
              </span>
            </div>
            <div className="mt-0.5 flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span>
                {dayFmt.format(new Date(line.time))} · Balance{' '}
                <span className={line.runningBalance < 0 ? 'text-oxblood' : ''}>
                  {plain.format(line.runningBalance)}
                </span>
              </span>
              <span className="-mr-2 flex shrink-0">
                <button
                  type="button"
                  onClick={() => onEdit(line)}
                  aria-label={`Edit ${line.note}`}
                  className="cursor-pointer px-2 py-2 text-brand underline decoration-1 underline-offset-4"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(line)}
                  aria-label={`Delete ${line.note}`}
                  className="cursor-pointer px-2 py-2 text-oxblood underline decoration-1 underline-offset-4"
                >
                  Delete
                </button>
              </span>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function PassbookTable({
  lines,
  onEdit,
  onDelete,
}: {
  lines: PassbookLine[]
  onEdit: (line: PassbookLine) => void
  onDelete: (line: PassbookLine) => void
}) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full min-w-2xl border-collapse text-sm">
        <thead>
          <tr className="border-y-[3px] border-double border-foreground text-left text-xs tracking-wide uppercase">
            <th className="py-2 pr-4 font-medium">Date</th>
            <th className="py-2 pr-4 font-medium">Particulars</th>
            <th className="py-2 pr-4 text-right font-medium">Out</th>
            <th className="py-2 pr-4 text-right font-medium">In</th>
            <th className="py-2 text-right font-medium">Balance</th>
            <th className="py-2 pl-6">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.map(line => {
            const isIncome = line.type === 'Income'
            return (
              <tr key={line.id} className="border-b hover:bg-muted">
                <td className="py-2.5 pr-4 whitespace-nowrap text-muted-foreground">
                  {dayFmt.format(new Date(line.time))}
                </td>
                <td className="max-w-[16rem] truncate py-2.5 pr-4">{line.note}</td>
                <td className="py-2.5 pr-4 text-right text-oxblood">
                  {isIncome ? '' : plain.format(line.amount)}
                </td>
                <td className="py-2.5 pr-4 text-right">{isIncome ? plain.format(line.amount) : ''}</td>
                <td
                  className={`py-2.5 text-right font-medium ${line.runningBalance < 0 ? 'text-oxblood' : ''}`}
                >
                  {plain.format(line.runningBalance)}
                </td>
                <td className="py-2.5 pl-6 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onEdit(line)}
                    aria-label={`Edit ${line.note}`}
                    className="cursor-pointer text-brand underline decoration-1 underline-offset-4 hover:decoration-2"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(line)}
                    aria-label={`Delete ${line.note}`}
                    className="ml-4 cursor-pointer text-oxblood underline decoration-1 underline-offset-4 hover:decoration-2"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

const timeFmt = new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit' })
const weekdayFmt = new Intl.DateTimeFormat('en-PH', { weekday: 'long', month: 'short', day: 'numeric' })

// Local calendar day, so entries group by the day the user saw them happen.
function localDayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function dayLabel(date: Date) {
  const today = new Date()
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (localDayKey(date) === localDayKey(today)) return 'Today'
  if (localDayKey(date) === localDayKey(yesterday)) return 'Yesterday'
  return weekdayFmt.format(date)
}

type HistoryDay = { key: string; label: string; net: number; entries: Transaction[] }

function groupByDay(list: Transaction[]): HistoryDay[] {
  const days = new Map<string, HistoryDay>()
  const newestFirst = [...list].sort((a, b) => b.time.localeCompare(a.time))
  for (const t of newestFirst) {
    const date = new Date(t.time)
    const key = localDayKey(date)
    let day = days.get(key)
    if (!day) {
      day = { key, label: dayLabel(date), net: 0, entries: [] }
      days.set(key, day)
    }
    day.entries.push(t)
    day.net += t.type === 'Income' ? t.amount : -t.amount
  }
  return [...days.values()]
}

function signed(amount: number) {
  return `${amount < 0 ? '−' : '+'}${plain.format(Math.abs(amount))}`
}

function TransactionHistory({
  transactions,
  open,
  onToggle,
  onSelect,
}: {
  transactions: Transaction[]
  open: boolean
  onToggle: () => void
  onSelect: (entry: Transaction) => void
}) {
  const days = groupByDay(transactions)
  const count = transactions.length

  return (
    <aside aria-label="Transaction history" className="min-w-0 lg:sticky lg:top-6 lg:self-start">
      {/* The button keeps its place in the tree in both states, so focus stays on it after a toggle. */}
      <div className={`mb-3 flex items-center gap-3 ${open ? 'justify-between' : 'lg:justify-center'}`}>
        {open && <h2 className="text-2xl">History</h2>}
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls="history-list"
          title={open ? 'Hide history' : 'Show history'}
          className={`flex cursor-pointer items-center gap-2 border border-foreground/40 text-sm hover:border-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
            open
              ? 'h-9 px-3 lg:w-9 lg:justify-center lg:px-0'
              : 'h-9 px-3 lg:h-auto lg:w-10 lg:flex-col lg:px-0 lg:py-3'
          }`}
        >
          {open ? (
            <>
              <ChevronUp aria-hidden className="size-4 lg:hidden" />
              <PanelRightClose aria-hidden className="hidden size-4 lg:block" />
              <span className="lg:sr-only">Hide history</span>
            </>
          ) : (
            <>
              <ChevronDown aria-hidden className="size-4 lg:hidden" />
              <PanelRightOpen aria-hidden className="hidden size-4 lg:block" />
              <span className="lg:[writing-mode:vertical-rl]">
                Show history <span className="text-muted-foreground">({count})</span>
              </span>
            </>
          )}
        </button>
      </div>
      <div
        id="history-list"
        hidden={!open}
        className="w-full border-t-[3px] border-double border-foreground lg:max-h-[calc(100svh-8rem)] lg:overflow-y-auto"
      >
        {days.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">
            Entries you log will show up here, newest first.
          </p>
        ) : (
          <ol>
            {days.map(day => (
              <li key={day.key} className="border-b py-4">
                <div className="flex items-baseline justify-between text-xs tracking-wide uppercase">
                  <span className="font-medium">{day.label}</span>
                  <span className={day.net < 0 ? 'text-oxblood' : 'text-muted-foreground'}>
                    {signed(day.net)}
                  </span>
                </div>
                <ul className="mt-1 text-sm">
                  {day.entries.map(t => {
                    const isIncome = t.type === 'Income'
                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => onSelect(t)}
                          title={`Edit ${t.note}`}
                          className="-mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-baseline justify-between gap-3 px-2 py-1.5 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-brand"
                        >
                          <span className="min-w-0">
                            <span className="block truncate">{t.note}</span>
                            <span className="text-xs text-muted-foreground">
                              {timeFmt.format(new Date(t.time))} · {isIncome ? 'Money in' : 'Money out'}
                            </span>
                          </span>
                          <span className={`shrink-0 ${isIncome ? '' : 'text-oxblood'}`}>
                            {signed(isIncome ? t.amount : -t.amount)}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </div>
    </aside>
  )
}

function SignOutDialog({ onConfirm }: { onConfirm: () => Promise<void> }) {
  const [signingOut, setSigningOut] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)

  async function confirm() {
    setSigningOut(true)
    try {
      await onConfirm()
    } catch {
      setSigningOut(false)
      toast.error("Couldn't sign you out. Please try again.")
    }
  }

  return (
    <Dialog>
      <DialogTrigger
        render={
          <button
            type="button"
            className="cursor-pointer underline decoration-1 underline-offset-4 hover:decoration-2"
          />
        }
      >
        Sign out
      </DialogTrigger>
      <DialogContent initialFocus={cancelRef} className="border-t-4 border-t-brand p-6">
        <DialogTitle>Sign out of MyPocket?</DialogTitle>
        <p className="mt-2 text-sm text-muted-foreground">
          Your entries are saved. You'll need to sign in again to see your passbook.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <DialogClose
            render={<Button ref={cancelRef} type="button" variant="outline" className="h-10 px-4" />}
          >
            Cancel
          </DialogClose>
          <Button type="button" onClick={confirm} disabled={signingOut} className="h-10 px-5">
            {signingOut ? 'Signing out…' : 'Sign out'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function EmptyPassbook() {
  return (
    <div className="border-y-[3px] border-double border-foreground py-10">
      <p className="font-heading text-xl">Nothing written down yet.</p>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        Start with what's in your wallet right now. Count it, log it as your opening balance,
        and every peso after that has somewhere to go.
      </p>
    </div>
  )
}
