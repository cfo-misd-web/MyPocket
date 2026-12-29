import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { db } from "../../packages/db/index"; // your drizzle instance
import * as schema from "../../packages/db/schema"
import {sendSignInEmail} from "./email"
import { createAuthMiddleware } from "better-auth/api";

export const auth = betterAuth({
    emailAndPassword: { 
    enabled: true, 
  },
    database: drizzleAdapter(db, {
        provider: "pg",
        schema, // or "mysql", "sqlite"
    }),
    user: {
        additionalFields: {
            role: {type: "string", required: false, defaultValue: "user", input: false}
        }
    },
    trustedOrigins: ["http://localhost:5173"],

    hooks: {
        after: createAuthMiddleware(async (ctx)=>{
            if(ctx.path !== "/sign-in/email") return
            const user = ctx.context.newSession?.user
            if(!user) return

            void sendSignInEmail(user.email, user.name).catch((err)=>
            console.error("sign-in Email Failed:", err))
        })
    }
});

