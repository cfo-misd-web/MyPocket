import { Hono } from "hono";
import { loginController } from "./index.js"

const routes = new Hono()
.get("/", loginController)
.post("/", loginController)
export default routes