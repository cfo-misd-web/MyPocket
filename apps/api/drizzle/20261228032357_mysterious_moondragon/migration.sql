DROP INDEX "transaction_userId_time_idx";--> statement-breakpoint
CREATE INDEX "transaction_userId_time_idx" ON "transactions" ("user_id","time");