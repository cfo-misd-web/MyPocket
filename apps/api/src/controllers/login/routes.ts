import { Hono } from "hono";
import { loginController } from "./index.js"

const routes = new Hono()
.post("/", loginController)

export default routes