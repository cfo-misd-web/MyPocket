import { useState, type ComponentProps } from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import * as z from "zod"
import { Button } from "@mypocket/ui/components/button"
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "@mypocket/ui/components/field"
import { Input } from "@mypocket/ui/components/input"
import { authClient } from "@/lib/auth-client"
import { AuthLayout, FormError, PasswordInput, inputClass } from "@/components/auth-layout"

const schema = z.object({
    email: z.email("That doesn't look like an email address"),
    password: z.string().min(8, "Passwords here are at least 8 characters"),
})
type LogInSchemaType = z.infer<typeof schema>
type FieldErrors = Partial<Record<keyof LogInSchemaType, { message: string }[]>>

export default function Login() {
    const navigate = useNavigate()
    const [values, setValues] = useState<LogInSchemaType>({ email: "", password: "" })
    const [errors, setErrors] = useState<FieldErrors>({})
    const [formError, setFormError] = useState<string | null>(null)
    const [submitting, setSubmitting] = useState(false)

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
        <AuthLayout>
            <form onSubmit={handleSubmit} noValidate className="w-full max-w-sm">
                <h2 className="mb-8 text-2xl">Open your passbook</h2>

                <FormError message={formError} />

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
                        <PasswordInput
                            id="password"
                            autoComplete="current-password"
                            value={values.password}
                            onChange={(e) => update("password", e.target.value)}
                            aria-invalid={!!errors.password}
                        />
                        <FieldError errors={errors.password} />
                    </Field>
                    <Button type="submit" disabled={submitting} className="h-10 w-full">
                        {submitting ? "Checking…" : "Log in"}
                    </Button>
                    <p className="text-sm text-muted-foreground">
                        New here?{" "}
                        <Link to="/signup" className="text-foreground underline underline-offset-4">
                            Make an account
                        </Link>
                    </p>
                </FieldGroup>
            </form>
        </AuthLayout>
    )
}
