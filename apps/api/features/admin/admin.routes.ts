import { Hono } from "hono"
import { count, desc, max } from "drizzle-orm"
import { defineHandler } from "hono/handler"
import { db } from "../../packages/db"
import { session, transactions, user } from "../../packages/db/schema"
import { requireAuth } from "../../src/middleware/require_auth"
import { requireAdmin } from "../../src/middleware/require_admin"


export const getUsers = defineHandler(async ()=>{
    const [users, sessions, entries] = await Promise.all([
        db
            .select({
                id: user.id,
                name: user.name,
                email: user.email,
                emailVerified: user.emailVerified,
                createdAt: user.createdAt,
            })
            .from (user)
            .orderBy(desc(user.createdAt)),
        db
            .select({
                id: session.id,
                userId: session.userId,
                createdAt: session.createdAt,
                updatedAt: session.updatedAt,
                expiresAt: session.expiresAt,
                ipAddress: session.ipAddress,
                userAgent: session.userAgent
            })
            .from (session)
            .orderBy(desc(session.createdAt)),

        db
            .select({
                userId: transactions.userId,
                entryCount: count(),
                lastEntryAt: max(transactions.createdAt)
            })
            .from(transactions)
            .groupBy(transactions.userId)
    ])

    const entriesByUser = new Map(entries.map((e)=>[e.userId, e]))

    return{
        generatedAt: new Date(),
        isSample: false,
        users: users.map((u)=>({
            ...u,
            sessions: sessions
                .filter((s)=>s.userId === u.id)
                .map(({userId: _, ...s}) => s),
            entryCount: entriesByUser.get(u.id)?.entryCount??0,
            lastEntryAt: entriesByUser.get(u.id)?.lastEntryAt?? null,
        }))
    }
})

const admin = new Hono()
.use(requireAuth)
.use(requireAdmin)
.get("/users", getUsers)

export default admin