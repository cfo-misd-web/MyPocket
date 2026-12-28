import { useState, type ComponentProps } from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import * as z from "zod"
import { toast } from "sonner"
import { Button } from "@mypocket/ui/components/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@mypocket/ui/components/field"
import { Input } from "@mypocket/ui/components/input"
import { authClient } from "@/lib/auth-client"
import { AuthLayout, FormError, PasswordInput, inputClass } from "@/components/auth-layout"

const schema = z.object({
    name: z.string().trim().min(1, "Tell us what to call you").max(60, "Keep it to 60 characters"),
    email: z.email("That doesn't look like an email address"),
    password: z
        .string()
        .min(8, "Use at least 8 characters")
        .max(128, "Keep it under 128 characters"),
})
type SignUpFields = z.infer<typeof schema>
type FieldErrors = Partial<Record<keyof SignUpFields, { message: string }[]>>

const serverDown = "Couldn't reach the server. Your details are fine; try again in a moment."

export default function SignUp() {
    const navigate = useNavigate()
    const [values, setValues] = useState<SignUpFields>({ name: "", email: "", password: "" })
    const [errors, setErrors] = useState<FieldErrors>({})
    const [formError, setFormError] = useState<string | null>(null)
    const [submitting, setSubmitting] = useState(false)

    function update(field: keyof SignUpFields, value: string) {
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
                const key = issue.path[0] as keyof SignUpFields
                ;(fieldErrors[key] ??= []).push({ message: issue.message })
            }
            setErrors(fieldErrors)
            const firstInvalid = (["name", "email", "password"] as const).find((key) => fieldErrors[key])
            if (firstInvalid) document.getElementById(`signup-${firstInvalid}`)?.focus()
            return
        }

        setSubmitting(true)
        try {
            const { error } = await authClient.signUp.email(result.data)
            if (error) {
                if (error.code?.startsWith("USER_ALREADY_EXISTS")) {
                    setErrors({ email: [{ message: "There's already an account with this email. Log in instead." }] })
                    document.getElementById("signup-email")?.focus()
                } else if (error.code === "PASSWORD_TOO_SHORT" || error.code === "PASSWORD_TOO_LONG") {
                    setErrors({ password: [{ message: error.message ?? "Pick a different password" }] })
                } else {
                    setFormError(serverDown)
                }
                return
            }
            // better-auth signs the new account in straight away.
            toast.success(`Welcome, ${result.data.name.split(" ")[0]}. Your passbook is ready.`)
            await navigate({ to: "/dashboard" })
        } catch {
            setFormError(serverDown)
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <AuthLayout>
            <form onSubmit={handleSubmit} noValidate className="w-full max-w-sm">
                <h2 className="mb-8 text-2xl">Start a passbook</h2>

                <FormError message={formError} />

                <FieldGroup>
                    <Field data-invalid={!!errors.name}>
                        <FieldLabel htmlFor="signup-name">Your name</FieldLabel>
                        <Input
                            id="signup-name"
                            autoComplete="name"
                            value={values.name}
                            onChange={(e) => update("name", e.target.value)}
                            aria-invalid={!!errors.name}
                            className={inputClass}
                        />
                        <FieldError errors={errors.name} />
                    </Field>
                    <Field data-invalid={!!errors.email}>
                        <FieldLabel htmlFor="signup-email">Email</FieldLabel>
                        <Input
                            id="signup-email"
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
                        <FieldLabel htmlFor="signup-password">Password</FieldLabel>
                        <PasswordInput
                            id="signup-password"
                            autoComplete="new-password"
                            value={values.password}
                            onChange={(e) => update("password", e.target.value)}
                            aria-invalid={!!errors.password}
                            aria-describedby="signup-password-hint"
                        />
                        {errors.password ? (
                            <FieldError errors={errors.password} />
                        ) : (
                            <FieldDescription id="signup-password-hint">At least 8 characters.</FieldDescription>
                        )}
                    </Field>
                    <Button type="submit" disabled={submitting} className="h-10 w-full">
                        {submitting ? "Setting up…" : "Create account"}
                    </Button>
                    <p className="text-sm text-muted-foreground">
                        Already have one?{" "}
                        <Link to="/" className="text-foreground underline underline-offset-4">
                            Log in
                        </Link>
                    </p>
                </FieldGroup>
            </form>
        </AuthLayout>
    )
}
