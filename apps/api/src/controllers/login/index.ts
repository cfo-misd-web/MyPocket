import type { Context } from "hono"
import * as z from "zod";
import { HTTPException } from "hono/http-exception"

const loginSchema = z.object({
    email: z.string(),
    password: z.string().min(8, "Minimum of 8 characters")
})
type LogInTypeSchema = z.infer<typeof loginSchema>;

export const loginController = async (c: Context) =>{
    const body = await c.req.json().catch(() => null)
    const result = loginSchema.safeParse(body);

    /**
     * @deprecated
     */
    const errorRes = new Response("Unauthorized",{status: 401})

    if(!result.success){

        throw new HTTPException(401, {res: errorRes});
    }


    const { email}: LogInTypeSchema = result.data;

    //DB IS NEEDED
    return c.json({message: "ok", email})

}