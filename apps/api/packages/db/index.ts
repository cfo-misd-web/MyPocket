import { drizzle } from "drizzle-orm/bun-sql"

const createDb = () => drizzle(Bun.env.DATABASE_URL!)

const globalForDb = globalThis as unknown as { db?: ReturnType<typeof createDb> }

export const db  = (globalForDb.db ??= createDb())