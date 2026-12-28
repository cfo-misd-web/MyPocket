import { defineHandler } from 'hono/handler'
import { db } from "../../packages/db"
import { transactions } from "../../packages/db/schema"
import { AuthEnv } from "../../src/middleware/require_auth";
import { and, desc, eq } from "drizzle-orm"
import { z } from 'zod';
import { HTTPException } from "hono/http-exception"

const idSchema = z.object({id: z.uuid()})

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

export const updateTransaction = defineHandler({param: idSchema, json: entrySchema})<AuthEnv>(
    async (c, {param,json}) => {
        const [row] = await db
        .update(transactions)
        .set({
            type: json.type,
            amount: Math.round(json.amount * 100),
            note: json.note,
            time: new Date(json.time)
        })
        .where(and(eq(transactions.id, param.id), eq(transactions.userId, c.var.user.id)))
        .returning({id: transactions.id})
    
    if(!row) throw new HTTPException(404, {message: "Entry not found"})
    return { id: row.id }
    },
)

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

export const deleteTransacton = defineHandler({param: idSchema})<AuthEnv>(
    async (c, {param}) => {
        const [row] = await db
        .delete(transactions)
        .where(and(eq(transactions.id, param.id), eq(transactions.userId, c.var.user.id)))
        .returning({id: transactions.id})

    if(!row) throw new HTTPException (404, {message: "Entry not found"})
        return { id: row.id}
    },
)