import { Context } from "hono"
import * as z from "zod";
import { HTTPException} from "hono/http-exception"
import {eq } from "drizzle-orm"
import { usersTable } from "../../../packages/db/schema";
import { db } from "../../../packages/db"

const loginSchema = z.object({
    email: z.string(),
    password: z.string().min(8, "Minimum of 8 characters")
})
type LogInTypeSchema = z.infer<typeof loginSchema>;

const unauthorized = () =>
    new HTTPException(401, {
        res: new Response("Unauthorized Action", {status: 401})
    })   
export const loginController = async (c: Context) =>{
    const body = await c.req.json().catch(() => null)
    const result = loginSchema.safeParse(body);

    if(!result.success){
        throw unauthorized();
    }

    const { email, password }: LogInTypeSchema = result.data

    const [user] = await db
        .select({
            id: usersTable.id,
            email: usersTable.email,
            password: usersTable.password
        })
        .from(usersTable)
        .where(eq(usersTable.email, email))

    if(!user){
        throw unauthorized();
    }

const isValid = await Bun.password.verify(password, user.password)
if(!isValid){
    throw unauthorized();
}

    return c.json({message:"ok", email: user.email})
}