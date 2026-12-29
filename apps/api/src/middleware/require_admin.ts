import { defineMiddleware } from "hono/handler"
import { AuthEnv } from "./require_auth";


export const requireAdmin = defineMiddleware<AuthEnv>(async (c, next )=>{
    if (c.var.user.role !== "admin") return c.json({message: "Admin Access Only"}, 403)

    await next()
})