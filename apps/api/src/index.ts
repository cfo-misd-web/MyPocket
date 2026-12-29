import { Hono } from "hono";
// import routes from "./controllers/login/routes"
import transaction from "../features/routes"
import { auth } from "./lib/auth";
import admin from "../features/admin/admin.routes"

const app = new Hono().basePath("/api");

app.on(["POST", "GET"], "/auth/*", (c)=> auth.handler(c.req.raw))

// app.route("/auth", routes)
app.route("/transactions", transaction)
app.route("/admin", admin)

export default app