import { defineHandler } from 'hono/handler'
import { db } from "../../packages/db"
import { transactions } from "../../packages/db/schema"
import { AuthEnv } from "../../src/middleware/require_auth";
import { desc, eq } from "drizzle-orm"
import { z } from 'zod';

const entrySchema = z.object({
    type: z.enum(["Income", "Expense"]),
    amount: z.number().positive().lt(1_000_000_000).multipleOf(0.01),
    note: z.string().trim().min(1).max(80),
    time: z.iso.datetime()
})

export const getTransaction = defineHandler<AuthEnv>(async(c)=>{
    const rows = await db
    .select({
        id: transactions.id,
        type: transactions.type,
        amount: transactions.amount,
        note: transactions.note,
        time: transactions.time,
    })
    .from(transactions)
    .where(eq(transactions.userId, c.var.user.id))
    .orderBy(desc(transactions.time), desc(transactions.createdAt))

    return rows.map((row)=>({ ...row, amount: row.amount  / 100}))
})

export const addTransaction = defineHandler({json: entrySchema})<AuthEnv>(
    async(c,{json})=>{
        const [row] = await db
        .insert(transactions)
        .values({
            userId: c.var.user.id,
            type: json.type,
            amount: Math.round(json.amount * 100),
            note: json.note,
            time: new Date (json.time)

        })
        .returning({id: transactions.id})

    c.status(201)
    return {id: row.id}
},)