import { Hono } from "hono"
import { count, desc, max, eq, param} from "drizzle-orm"
import { defineHandler } from "hono/handler"
import { db } from "../../packages/db"
import { session, transactions, user } from "../../packages/db/schema"
import { requireAuth } from "../../src/middleware/require_auth"
import { requireAdmin } from "../../src/middleware/require_admin"
import { AuthEnv } from "../../src/middleware/require_auth";
import { z } from "zod";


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

const userIdSchema = z.object({id: z.string().min(1)})

export const deleteUser = defineHandler({param: userIdSchema})<AuthEnv>(
    async(c, {param})=>{
        if (param.id === c.var.user.id){
            return c.json({message: "You can't delete your own account"}, 400)
        }

        const [row] = await db
        .delete(user)
        .where(eq(user.id, param.id))
        .returning({id: user.id})

        if(!row) return c.json({message: "The account you're trying to delete is no longer exist"}, 404)
        return {id: row.id}
    }
)

const admin = new Hono()
.use(requireAuth)
.use(requireAdmin)
.get("/users", getUsers)
.delete("/users/:id", deleteUser)

export default admin