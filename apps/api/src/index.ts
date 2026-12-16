import { Hono } from "hono";
import routes from "./controllers/login/routes"

const app = new Hono();

app.route("/auth", routes)


export default app