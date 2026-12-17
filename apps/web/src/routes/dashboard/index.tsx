import type { ReactNode } from 'react'
import { authClient } from '@/lib/auth-client';
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { Button } from '@mypocket/ui/components/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@mypocket/ui/components/card'
import {
  ArrowDownLeft,
  ArrowUpRight,
  LogOut,
  Plus,
  Wallet,
} from 'lucide-react'

export const Route = createFileRoute('/dashboard/')({
  beforeLoad: async () =>{
    const { data } = await authClient.getSession()

    if(!data){
      alert("Need to login")
      throw redirect({to:"/"})
    }
  },

  component: RouteComponent,
})

type Transaction = {
  id: number
  amount: number
  type: 'Income' | 'Expense'
  note: string
  time: string
}

// Placeholder data until the dashboard is wired to the API.
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString()
const transactions: Transaction[] = [
  { id: 1, amount: 25000, type: 'Income', note: 'Salary', time: daysAgo(0) },
  { id: 2, amount: 120, type: 'Expense', note: 'Fare', time: daysAgo(0) },
  { id: 3, amount: 450, type: 'Expense', note: 'Lunch', time: daysAgo(1) },
  { id: 4, amount: 1800, type: 'Expense', note: 'Groceries', time: daysAgo(2) },
  { id: 5, amount: 3000, type: 'Income', note: 'Freelance', time: daysAgo(3) },
  { id: 6, amount: 1500, type: 'Expense', note: 'Internet bill', time: daysAgo(4) },
]

const CURRENCY = 'PHP'
const money = new Intl.NumberFormat(undefined, { style: 'currency', currency: CURRENCY })
const dateFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function RouteComponent() {
  const navigate = useNavigate()
  const { data: session } = authClient.useSession()

  const income = transactions.filter(t => t.type === 'Income').reduce((s, t) => s + t.amount, 0)
  const expenses = transactions.filter(t => t.type === 'Expense').reduce((s, t) => s + t.amount, 0)
  const balance = income - expenses

  async function signOut() {
    await authClient.signOut()
    await navigate({ to: '/' })
  }

  return (
    <div className="min-h-svh bg-muted/40">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2 font-semibold">
            <Wallet className="size-5" />
            MyPocket
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {session?.user.name || session?.user.email}
            </span>
            <Button variant="outline" size="sm" onClick={signOut}>
              <LogOut /> Sign out
            </Button> 
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-8">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-2xl font-bold">Dashboard</h1>
            <p className="text-sm text-muted-foreground">Overview of your money</p>
          </div>
          <Button>
            <Plus /> Add transaction
          </Button>
        </div>

        <section className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Balance" value={money.format(balance)} icon={<Wallet className="size-4" />} />
          <StatCard
            label="Income"
            value={money.format(income)}
            icon={<ArrowDownLeft className="size-4 text-emerald-600" />}
          />
          <StatCard
            label="Expenses"
            value={money.format(expenses)}
            icon={<ArrowUpRight className="size-4 text-red-600" />}
          />
        </section>

        <Card>
          <CardHeader>
            <CardTitle>Recent transactions</CardTitle>
            <CardDescription>Your latest income and expenses</CardDescription>
          </CardHeader>
          <CardContent>
            {transactions.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No transactions yet.</p>
            ) : (
              <ul className="divide-y">
                {transactions.map(t => {
                  const isIncome = t.type === 'Income'
                  return (
                    <li key={t.id} className="flex items-center justify-between py-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex size-9 items-center justify-center rounded-full ${
                            isIncome ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {isIncome ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
                        </div>
                        <div>
                          <p className="font-medium">{t.note}</p>
                          <p className="text-xs text-muted-foreground">{dateFmt.format(new Date(t.time))}</p>
                        </div>
                      </div>
                      <span className={`font-semibold tabular-nums ${isIncome ? 'text-emerald-700' : 'text-red-700'}`}>
                        {isIncome ? '+' : '−'}{money.format(t.amount)}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}

function StatCard({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardDescription>{label}</CardDescription>
        {icon}
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  )
}
