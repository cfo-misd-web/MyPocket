import { useState, type ComponentProps, type ReactNode } from "react"
import { Eye, EyeOff } from "lucide-react"
import { Input } from "@mypocket/ui/components/input"

export const inputClass =
    "h-10 border-foreground/40 bg-transparent px-3 focus-visible:border-foreground focus-visible:ring-0"

// Brand panel on the left, the form on the right. Shared by log in and sign up.
export function AuthLayout({ children }: { children: ReactNode }) {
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

            <section className="flex items-center p-6 md:p-10">{children}</section>
        </main>
    )
}

export function FormError({ message }: { message: string | null }) {
    if (!message) return null
    return (
        <p role="alert" className="mb-6 border-l-2 border-oxblood pl-3 text-sm text-oxblood">
            {message}
        </p>
    )
}

export function PasswordInput({ id, className, ...props }: ComponentProps<typeof Input> & { id: string }) {
    const [visible, setVisible] = useState(false)
    return (
        <div className="relative">
            <Input
                id={id}
                type={visible ? "text" : "password"}
                className={`${inputClass} pr-10 ${className ?? ""}`}
                {...props}
            />
            <button
                type="button"
                onClick={() => setVisible((s) => !s)}
                aria-label={visible ? "Hide password" : "Show password"}
                aria-pressed={visible}
                aria-controls={id}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground outline-none hover:text-foreground focus-visible:text-foreground focus-visible:ring-1 focus-visible:ring-foreground"
            >
                {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
        </div>
    )
}
