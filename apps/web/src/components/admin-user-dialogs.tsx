import { useRef, useState, type ComponentProps, type RefObject } from 'react'
import * as z from 'zod'
import { Button } from '@mypocket/ui/components/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@mypocket/ui/components/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@mypocket/ui/components/field'
import { Input } from '@mypocket/ui/components/input'
import { FormError, PasswordInput, inputClass } from '@/components/auth-layout'
import {
  AdminApiError,
  createUser,
  deleteUser,
  updateUser,
  type MonitoredUser,
  type UserChanges,
  type UserRole,
} from '@/lib/admin-users'

type Fields = { name: string; email: string; password: string; role: UserRole }
type FieldErrors = Partial<Record<keyof Fields, { message: string }[]>>

// Same rules as sign-up, so an admin can't create an account a user couldn't.
const name = z.string().min(1, 'Enter a name').max(60, 'Keep it to 60 characters')
const email = z.email("That doesn't look like an email address")
const role = z.enum(['user', 'admin'])
const password = z.string().min(8, 'Use at least 8 characters').max(128, 'Keep it under 128 characters')

const createSchema = z.object({ name, email, password, role })
const editSchema = z.object({ name, email, role })

const ROLES: { value: UserRole; label: string }[] = [
  { value: 'user', label: 'User' },
  { value: 'admin', label: 'Admin' },
]

const FIELD_ORDER = ['name', 'email', 'password'] as const

function UserForm({
  mode,
  initial,
  nameRef,
  lockRole,
  saveLabel,
  savingLabel,
  onSave,
}: {
  mode: 'create' | 'edit'
  initial: Fields
  nameRef: RefObject<HTMLInputElement | null>
  lockRole?: boolean
  saveLabel: string
  savingLabel: string
  /** Throw AdminApiError to show the server's answer in the form. */
  onSave: (values: Fields) => Promise<void>
}) {
  const [values, setValues] = useState<Fields>(initial)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const id = (field: keyof Fields) => `admin-user-${mode}-${field}`

  function update<K extends keyof Fields>(field: K, value: Fields[K]) {
    setValues(v => ({ ...v, [field]: value }))
    if (errors[field]) setErrors(e => ({ ...e, [field]: undefined }))
    if (formError) setFormError(null)
  }

  function showFieldError(field: keyof Fields, message: string) {
    setErrors({ [field]: [{ message }] })
    document.getElementById(id(field))?.focus()
  }

  const handleSubmit: NonNullable<ComponentProps<'form'>['onSubmit']> = async e => {
    e.preventDefault()
    const trimmed = { ...values, name: values.name.trim(), email: values.email.trim().toLowerCase() }
    const result = (mode === 'create' ? createSchema : editSchema).safeParse(trimmed)
    if (!result.success) {
      const fieldErrors: FieldErrors = {}
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof Fields
        ;(fieldErrors[key] ??= []).push({ message: issue.message })
      }
      setErrors(fieldErrors)
      const firstInvalid = FIELD_ORDER.find(key => fieldErrors[key])
      if (firstInvalid) document.getElementById(id(firstInvalid))?.focus()
      return
    }

    setSaving(true)
    try {
      await onSave(trimmed)
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 409) {
        showFieldError('email', 'Another account already uses this email.')
      } else {
        setFormError(err instanceof Error ? err.message : "Couldn't save. Try again in a moment.")
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-5">
      <FormError message={formError} />
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor={id('name')}>Name</FieldLabel>
          <Input
            ref={nameRef}
            id={id('name')}
            autoComplete="off"
            value={values.name}
            onChange={e => update('name', e.target.value)}
            aria-invalid={!!errors.name}
            className={inputClass}
          />
          <FieldError errors={errors.name} />
        </Field>

        <Field data-invalid={!!errors.email}>
          <FieldLabel htmlFor={id('email')}>Email</FieldLabel>
          <Input
            id={id('email')}
            type="email"
            autoComplete="off"
            value={values.email}
            onChange={e => update('email', e.target.value)}
            aria-invalid={!!errors.email}
            className={inputClass}
          />
          <FieldError errors={errors.email} />
        </Field>

        {mode === 'create' && (
          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor={id('password')}>Password</FieldLabel>
            <PasswordInput
              id={id('password')}
              autoComplete="new-password"
              value={values.password}
              onChange={e => update('password', e.target.value)}
              aria-invalid={!!errors.password}
              aria-describedby={`${id('password')}-hint`}
            />
            {errors.password ? (
              <FieldError errors={errors.password} />
            ) : (
              <FieldDescription id={`${id('password')}-hint`}>
                At least 8 characters. Pass it to them privately.
              </FieldDescription>
            )}
          </Field>
        )}

        <fieldset disabled={lockRole}>
          <legend className="mb-3 text-sm font-medium">Role</legend>
          <div className="grid grid-cols-2 border border-foreground/40 has-disabled:opacity-60">
            {ROLES.map(r => (
              <label
                key={r.value}
                className="cursor-pointer py-2 text-center text-sm has-checked:bg-brand has-checked:text-brand-foreground has-disabled:cursor-not-allowed has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
              >
                <input
                  type="radio"
                  name={id('role')}
                  value={r.value}
                  checked={values.role === r.value}
                  onChange={() => update('role', r.value)}
                  className="sr-only"
                />
                {r.label}
              </label>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {lockRole
              ? "You can't change your own role; another admin has to."
              : 'Admins can see every account and change or delete them.'}
          </p>
        </fieldset>

        <div className="flex justify-end gap-3">
          <DialogClose render={<Button type="button" variant="outline" className="h-10 px-4" />}>
            Cancel
          </DialogClose>
          <Button type="submit" disabled={saving} className="h-10 px-5">
            {saving ? savingLabel : saveLabel}
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}

export function CreateUserDialog({ onCreated }: { onCreated: (name: string) => void }) {
  const [open, setOpen] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="h-9 px-4" />}>New user</DialogTrigger>
      <DialogContent initialFocus={nameRef} className="border-t-4 border-t-brand p-6">
        <DialogTitle>New user</DialogTitle>
        {/* Unmounts on close, so the form starts blank every time. */}
        <UserForm
          mode="create"
          initial={{ name: '', email: '', password: '', role: 'user' }}
          nameRef={nameRef}
          saveLabel="Create user"
          savingLabel="Creating…"
          onSave={async values => {
            await createUser(values)
            setOpen(false)
            onCreated(values.name)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

// Open whenever there is a user to edit.
export function EditUserDialog({
  user,
  isSelf,
  onSaved,
  onClose,
}: {
  user: MonitoredUser | null
  isSelf: boolean
  onSaved: (name: string) => void
  onClose: () => void
}) {
  const nameRef = useRef<HTMLInputElement>(null)

  return (
    <Dialog open={user !== null} onOpenChange={open => !open && onClose()}>
      <DialogContent initialFocus={nameRef} className="border-t-4 border-t-brand p-6">
        <DialogTitle>Edit user</DialogTitle>
        {user && (
          <UserForm
            key={user.id}
            mode="edit"
            initial={{ name: user.name, email: user.email, password: '', role: user.role ?? 'user' }}
            nameRef={nameRef}
            lockRole={isSelf}
            saveLabel="Save changes"
            savingLabel="Saving…"
            onSave={async values => {
              // Send only what changed. If the role wasn't loaded, never send one
              // the admin didn't pick, so an admin can't be demoted by accident.
              const changes: UserChanges = {}
              if (values.name !== user.name) changes.name = values.name
              if (values.email !== user.email.toLowerCase()) changes.email = values.email
              if (values.role !== (user.role ?? 'user')) changes.role = values.role
              if (Object.keys(changes).length === 0) return onClose()
              await updateUser(user.id, changes)
              onSaved(values.name)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

// Open whenever there is a user to delete.
export function DeleteUserDialog({
  user,
  onDeleted,
  onClose,
}: {
  user: MonitoredUser | null
  onDeleted: (user: MonitoredUser) => void
  onClose: () => void
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)

  return (
    <Dialog open={user !== null} onOpenChange={open => !open && onClose()}>
      <DialogContent initialFocus={cancelRef} className="border-t-4 border-t-oxblood p-6">
        {user && <DeleteBody key={user.id} user={user} cancelRef={cancelRef} onDeleted={onDeleted} />}
      </DialogContent>
    </Dialog>
  )
}

function DeleteBody({
  user,
  cancelRef,
  onDeleted,
}: {
  user: MonitoredUser
  cancelRef: RefObject<HTMLButtonElement | null>
  onDeleted: (user: MonitoredUser) => void
}) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const entries = user.entryCount === 1 ? '1 entry' : `${user.entryCount} entries`

  async function confirm() {
    setDeleting(true)
    setError(null)
    try {
      await deleteUser(user.id)
      onDeleted(user)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't delete this account. Try again in a moment.")
      setDeleting(false)
    }
  }

  return (
    <>
      <DialogTitle className="break-words">Delete {user.name}?</DialogTitle>
      <p className="mt-2 text-sm text-muted-foreground">
        This removes <span className="text-foreground">{user.email}</span>, their {entries}, and signs them
        out of every device. It can't be undone.
      </p>
      {error && (
        <p role="alert" className="mt-4 border-l-2 border-oxblood pl-3 text-sm text-oxblood">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <DialogClose render={<Button ref={cancelRef} type="button" variant="outline" className="h-10 px-4" />}>
          Cancel
        </DialogClose>
        <Button
          type="button"
          onClick={confirm}
          disabled={deleting}
          className="h-10 bg-oxblood px-5 text-background hover:bg-oxblood/85"
        >
          {deleting ? 'Deleting…' : 'Delete account'}
        </Button>
      </div>
    </>
  )
}
