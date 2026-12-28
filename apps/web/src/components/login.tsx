import { useState, type ComponentProps } from "react"
import { useNavigate } from "@tanstack/react-router"
import * as z from "zod"
import { Eye, EyeOff } from "lucide-react"
import { Button } from "@mypocket/ui/components/button"
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "@mypocket/ui/components/field"
import { Input } from "@mypocket/ui/components/input"
import { authClient } from "@/lib/auth-client"

const schema = z.object({
    email: z.email("That doesn't look like an email address"),
    password: z.string().min(8, "Passwords here are at least 8 characters"),
})
type LogInSchemaType = z.infer<typeof schema>
type FieldErrors = Partial<Record<keyof LogInSchemaType, { message: string }[]>>

const inputClass = "h-10 border-foreground/40 bg-transparent px-3 focus-visible:border-foreground focus-visible:ring-0"

export default function Login() {
    const navigate = useNavigate()
    const [values, setValues] = useState<LogInSchemaType>({ email: "", password: "" })
    const [errors, setErrors] = useState<FieldErrors>({})
    const [formError, setFormError] = useState<string | null>(null)
    const [submitting, setSubmitting] = useState(false)
    const [showPassword, setShowPassword] = useState(false)

    function update(field: keyof LogInSchemaType, value: string) {
        setValues((v) => ({ ...v, [field]: value }))
        if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }))
        if (formError) setFormError(null)
    }

    const handleSubmit: NonNullable<ComponentProps<"form">["onSubmit"]> = async (e) => {
        e.preventDefault()
        const result = schema.safeParse(values)
        if (!result.success) {
            const fieldErrors: FieldErrors = {}
            for (const issue of result.error.issues) {
                const key = issue.path[0] as keyof LogInSchemaType
                ;(fieldErrors[key] ??= []).push({ message: issue.message })
            }
            setErrors(fieldErrors)
            return
        }

        setSubmitting(true)
        try {
            const { error } = await authClient.signIn.email({
                email: result.data.email,
                password: result.data.password,
            })

            if (error) {
                setFormError(
                    error.status === 401
                        ? "That email and password don't match an account. Check for typos, or caps lock."
                        : "Couldn't reach the server. Your details are fine; try again in a moment."
                )
                return
            }
            await navigate({ to: "/dashboard" })
        } catch {
            setFormError("Couldn't reach the server. Your details are fine; try again in a moment.")
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <main className="grid min-h-svh md:grid-cols-[1.2fr_1fr]">
            <section className="flex flex-col justify-between border-b border-foreground p-6 md:border-r md:border-b-0 md:p-10">
                <span className="font-heading text-xl italic">MyPocket</span>
                <div className="py-12 md:py-0">
                    <h1 className="max-w-lg font-heading text-5xl leading-[1.05] md:text-7xl">
                        Where did the money go?
                    </h1>
                    <p className="mt-6 max-w-sm text-sm text-muted-foreground">
                        A passbook for your own pesos. Write down what comes in and what goes out,
                        and the running balance keeps itself.
                    </p>
                </div>
                <p className="hidden text-xs text-muted-foreground md:block">Amounts in PHP.</p>
            </section>

            <section className="flex items-center p-6 md:p-10">
                <form onSubmit={handleSubmit} noValidate className="w-full max-w-sm">
                    <h2 className="mb-8 text-2xl">Open your passbook</h2>

                    {formError && (
                        <p role="alert" className="mb-6 border-l-2 border-oxblood pl-3 text-sm text-oxblood">
                            {formError}
                        </p>
                    )}

                    <FieldGroup>
                        <Field data-invalid={!!errors.email}>
                            <FieldLabel htmlFor="email">Email</FieldLabel>
                            <Input
                                id="email"
                                type="email"
                                autoComplete="email"
                                value={values.email}
                                onChange={(e) => update("email", e.target.value)}
                                aria-invalid={!!errors.email}
                                className={inputClass}
                            />
                            <FieldError errors={errors.email} />
                        </Field>
                        <Field data-invalid={!!errors.password}>
                            <div className="flex items-baseline">
                                <FieldLabel htmlFor="password">Password</FieldLabel>
                                <a
                                    href="#"
                                    className="ml-auto text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                                >
                                    Forgot it?
                                </a>
                            </div>
                            <div className="relative">
                                <Input
                                    id="password"
                                    type={showPassword ? "text" : "password"}
                                    autoComplete="current-password"
                                    value={values.password}
                                    onChange={(e) => update("password", e.target.value)}
                                    aria-invalid={!!errors.password}
                                    className={`${inputClass} pr-10`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((s) => !s)}
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                    aria-pressed={showPassword}
                                    aria-controls="password"
                                    className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground outline-none hover:text-foreground focus-visible:text-foreground focus-visible:ring-1 focus-visible:ring-foreground"
                                >
                                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                </button>
                            </div>
                            <FieldError errors={errors.password} />
                        </Field>
                        <Button type="submit" disabled={submitting} className="h-10 w-full">
                            {submitting ? "Checking…" : "Log in"}
                        </Button>
                        <p className="text-sm text-muted-foreground">
                            New here?{" "}
                            <a href="#" className="text-foreground underline underline-offset-4">
                                Make an account
                            </a>
                        </p>
                    </FieldGroup>
                </form>
            </section>
        </main>
    )
}
