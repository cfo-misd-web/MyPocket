import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { db } from "../../packages/db/index"; // your drizzle instance
import * as schema from "../../packages/db/schema"
export const auth = betterAuth({
    emailAndPassword: { 
    enabled: true, 
  },
    database: drizzleAdapter(db, {
        provider: "pg",
        schema, // or "mysql", "sqlite"
    }),
    trustedOrigins: ["http://localhost:5173"]
});

