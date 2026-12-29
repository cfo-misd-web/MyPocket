import { auth } from "../../src/lib/auth"

async function main() {
    const email = Bun.env.ADMIN_EMAIL?.trim().toLowerCase()
    const password = Bun.env.ADMIN_PASSWORD

    if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD first")
    if (password.length < 12) throw new Error("ADMIN_PASSWORD needs at least 12 characters")

    const { internalAdapter, password: passwords } = await auth.$context
    const existing = await internalAdapter.findUserByEmail(email)

    let userId = existing?.user.id
    if (userId) {
        await internalAdapter.updatePassword(userId, await passwords.hash(password))
        await internalAdapter.deleteUserSessions(userId)
    } else {
        const created = await auth.api.signUpEmail({ body: { name: "Admin", email, password } })
        userId = created.user.id
    }

    await internalAdapter.updateUser(userId, { role: "admin" })
    console.log(existing ? "Admin updated" : "Admin created")
}

main()
    .then(() => process.exit(0))
    .catch((err) => {
        console.error("Seed failed:", err.message)
        process.exit(1)
    })