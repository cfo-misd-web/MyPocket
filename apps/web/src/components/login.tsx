import { useState, type ComponentProps } from "react"
import { useNavigate } from "@tanstack/react-router"
import * as z from "zod"
import { Button } from "@mypocket/ui/components/button"
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@mypocket/ui/components/card"
import {
    Field,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "@mypocket/ui/components/field"
import { Input } from "@mypocket/ui/components/input"
import { auth0 } from "better-auth/plugins";
import { authClient } from "@/lib/auth-client";
import { userAc } from "better-auth/plugins/admin/access";

const schema = z.object({
    email: z.email("Enter a valid email address"),
    password: z.string().min(8, "At least 8 characters"),
})
type LogInSchemaType = z.infer<typeof schema>
type FieldErrors = Partial<Record<keyof LogInSchemaType, { message: string }[]>>

export default function Login() {
    const navigate = useNavigate()
    const [values, setValues] = useState<LogInSchemaType>({ email: "", password: "" })
    const [errors, setErrors] = useState<FieldErrors>({})
    const [submitting, setSubmitting] = useState(false)

    function update(field: keyof LogInSchemaType, value: string) {
        setValues((v) => ({ ...v, [field]: value }))
        if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }))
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
                password: result.data.password
            })
    
            if(error){
                alert("Invalid email or password")
                return
            }
            await navigate({ to: "/dashboard" })
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <main className="flex min-h-svh items-center justify-center bg-muted/40 p-6">
            <Card className="w-full max-w-sm">
                <CardHeader>
                    <CardTitle>Login to your account</CardTitle>
                    <CardDescription className="font-sans font-bold text-2xl">Welcome to MyPocket.me</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} noValidate>
                        <FieldGroup>
                            <Field data-invalid={!!errors.email}>
                                <FieldLabel htmlFor="email">Email</FieldLabel>
                                <Input
                                    id="email"
                                    type="email"
                                    autoComplete="email"
                                    placeholder="you@example.com"
                                    value={values.email}
                                    onChange={(e) => update("email", e.target.value)}
                                    aria-invalid={!!errors.email}
                                />
                                <FieldError errors={errors.email} />
                            </Field>
                            <Field data-invalid={!!errors.password}>
                                <div className="flex items-center">
                                    <FieldLabel htmlFor="password">Password</FieldLabel>
                                    <a
                                        href="#"
                                        className="ml-auto text-sm underline-offset-4 hover:underline"
                                    >
                                        Forgot your password?
                                    </a>
                                </div>
                                <Input
                                    id="password"
                                    type="password"
                                    autoComplete="current-password"
                                    value={values.password}
                                    onChange={(e) => update("password", e.target.value)}
                                    aria-invalid={!!errors.password}
                                />
                                <FieldError errors={errors.password} />
                            </Field>
                            <Field>
                                <Button type="submit" disabled={submitting}>
                                    {submitting ? "Logging in…" : "Login"}
                                </Button>
                                <FieldDescription className="text-center">
                                    Don&apos;t have an account? <a href="#">Sign up</a>
                                </FieldDescription>
                            </Field>
                        </FieldGroup>
                    </form>
                </CardContent>
            </Card>
        </main>
    )
}
