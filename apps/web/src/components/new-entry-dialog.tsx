import { useRef, useState, type ComponentProps } from 'react'
import * as z from 'zod'
import { Button } from '@mypocket/ui/components/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@mypocket/ui/components/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@mypocket/ui/components/field'
import { Input } from '@mypocket/ui/components/input'

export type NewEntry = {
  type: 'Income' | 'Expense'
  amount: number
  note: string
  time: string
}

type EntryFields = { type: NewEntry['type']; amount: string; note: string; date: string }
type EntryErrors = Partial<Record<keyof EntryFields, { message: string }[]>>

// Local calendar date as YYYY-MM-DD, the format <input type="date"> uses.
function toLocalDate(day: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
}

const localToday = () => toLocalDate(new Date())

// Today's entries keep the current time so they sort last; other days use noon.
function toTimestamp(date: string) {
  return (date === localToday() ? new Date() : new Date(`${date}T12:00:00`)).toISOString()
}

const entrySchema = z.object({
  type: z.enum(['Income', 'Expense']),
  amount: z
    .string()
    .trim()
    .regex(/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/, 'Enter an amount in pesos, like 120 or 1,250.50')
    .transform(value => Number(value.replaceAll(',', '')))
    .refine(value => value > 0, 'The amount has to be more than zero')
    .refine(value => value < 1_000_000_000, 'That amount is too large to log'),
  note: z.string().trim().min(1, 'Write what this was for').max(80, 'Keep it to 80 characters'),
  date: z
    .string()
    .min(1, 'Pick a date')
    .refine(value => value <= localToday(), "That date hasn't happened yet"),
})

const inputClass =
  'h-10 border-foreground/40 bg-transparent px-3 focus-visible:border-foreground focus-visible:ring-0'

const directions = [
  { value: 'Expense', label: 'Money out' },
  { value: 'Income', label: 'Money in' },
] as const

export function NewEntryDialog({ onAdd }: { onAdd: (entry: NewEntry) => void }) {
  const [open, setOpen] = useState(false)
  const amountRef = useRef<HTMLInputElement>(null)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="h-9 px-4" />}>New entry</DialogTrigger>
      <DialogContent initialFocus={amountRef} className="border-t-4 border-t-brand p-6">
        <DialogTitle>New entry</DialogTitle>
        {/* Unmounts on close, so the form starts blank every time. */}
        <EntryForm
          amountRef={amountRef}
          saveLabel="Save entry"
          onSave={entry => {
            onAdd(entry)
            setOpen(false)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

// Open whenever there is an entry to edit.
export function EditEntryDialog({
  entry,
  onSave,
  onClose,
}: {
  entry: NewEntry | null
  onSave: (entry: NewEntry) => void
  onClose: () => void
}) {
  const amountRef = useRef<HTMLInputElement>(null)

  return (
    <Dialog open={entry !== null} onOpenChange={open => !open && onClose()}>
      <DialogContent initialFocus={amountRef} className="border-t-4 border-t-brand p-6">
        <DialogTitle>Edit entry</DialogTitle>
        {entry && (
          <EntryForm amountRef={amountRef} initial={entry} saveLabel="Save changes" onSave={onSave} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function EntryForm({
  amountRef,
  initial,
  saveLabel,
  onSave,
}: {
  amountRef: React.RefObject<HTMLInputElement | null>
  initial?: NewEntry
  saveLabel: string
  onSave: (entry: NewEntry) => void
}) {
  const [today] = useState(localToday)
  const [values, setValues] = useState<EntryFields>({
    type: initial?.type ?? 'Expense',
    amount: initial ? String(initial.amount) : '',
    note: initial?.note ?? '',
    date: initial ? toLocalDate(new Date(initial.time)) : today,
  })
  const [errors, setErrors] = useState<EntryErrors>({})

  function update(field: keyof EntryFields, value: string) {
    setValues(v => ({ ...v, [field]: value }))
    if (errors[field]) setErrors(e => ({ ...e, [field]: undefined }))
  }

  const handleSubmit: NonNullable<ComponentProps<'form'>['onSubmit']> = e => {
    e.preventDefault()
    const result = entrySchema.safeParse(values)
    if (!result.success) {
      const fieldErrors: EntryErrors = {}
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof EntryFields
        ;(fieldErrors[key] ??= []).push({ message: issue.message })
      }
      setErrors(fieldErrors)
      const firstInvalid = (['amount', 'note', 'date'] as const).find(key => fieldErrors[key])
      if (firstInvalid) document.getElementById(`entry-${firstInvalid}`)?.focus()
      return
    }

    const { type, amount, note, date } = result.data
    // Same day: keep the original time so the entry holds its place in the passbook.
    const sameDay = initial && toLocalDate(new Date(initial.time)) === date
    onSave({ type, amount, note, time: sameDay ? initial.time : toTimestamp(date) })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-5">
      <FieldGroup>
        <fieldset>
          <legend className="sr-only">Direction</legend>
          <div className="grid grid-cols-2 border border-foreground/40">
            {directions.map(({ value, label }) => (
              <label
                key={value}
                className="cursor-pointer py-2 text-center text-sm has-checked:bg-brand has-checked:text-brand-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
              >
                <input
                  type="radio"
                  name="type"
                  value={value}
                  checked={values.type === value}
                  onChange={() => update('type', value)}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <Field data-invalid={!!errors.amount}>
          <FieldLabel htmlFor="entry-amount">Amount in pesos</FieldLabel>
          <Input
            ref={amountRef}
            id="entry-amount"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={values.amount}
            onChange={e => update('amount', e.target.value)}
            aria-invalid={!!errors.amount}
            className={`${inputClass} h-14 text-right font-heading text-3xl md:text-3xl`}
          />
          <FieldError errors={errors.amount} />
        </Field>

        <Field data-invalid={!!errors.note}>
          <FieldLabel htmlFor="entry-note">Particulars</FieldLabel>
          <Input
            id="entry-note"
            autoComplete="off"
            placeholder="Jeepney fare, groceries, salary"
            value={values.note}
            onChange={e => update('note', e.target.value)}
            aria-invalid={!!errors.note}
            className={inputClass}
          />
          <FieldError errors={errors.note} />
        </Field>

        <Field data-invalid={!!errors.date}>
          <FieldLabel htmlFor="entry-date">Date</FieldLabel>
          <Input
            id="entry-date"
            type="date"
            max={today}
            value={values.date}
            onChange={e => update('date', e.target.value)}
            aria-invalid={!!errors.date}
            className={inputClass}
          />
          <FieldError errors={errors.date} />
        </Field>

        <div className="flex justify-end gap-3">
          <DialogClose render={<Button type="button" variant="outline" className="h-10 px-4" />}>
            Cancel
          </DialogClose>
          <Button type="submit" className="h-10 px-5">
            {saveLabel}
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}
