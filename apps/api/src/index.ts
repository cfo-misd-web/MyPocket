import { Hono } from "hono";
import routes from "./controllers/login/routes"
import transaction from "../features/transactions/routes"

const app = new Hono();

app.route("/auth", routes)
app.route("/transactions", transaction)

export default app