import { Hono } from "hono";
// import routes from "./controllers/login/routes"
import transaction from "../features/routes"
import { auth } from "./lib/auth";

const app = new Hono().basePath("/api");

app.on(["POST", "GET"], "/auth/*", (c)=> auth.handler(c.req.raw))

// app.route("/auth", routes)
app.route("/transactions", transaction)

export default app