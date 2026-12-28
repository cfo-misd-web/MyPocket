import { defineMiddleware } from "hono/handler"
import { auth } from "../lib/auth"

export type AuthEnv = {
    Variables: {user: typeof auth.$Infer.Session.user}
}

export const requireAuth = defineMiddleware<AuthEnv>(async (c, next)=>{
    const session = await auth.api.getSession({headers: c.req.raw.headers})
    if(!session) return c.json({message: "Please sign-in"}, 401)

    c.set("user", session.user)
    await next()
})