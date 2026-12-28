import {Hono} from "hono"
import { addTransaction, getTransaction } from "./transactions/transaction.routes";
import { requireAuth } from "../src/middleware/require_auth";

const transaction = new Hono()
.use(requireAuth)
.get("/", getTransaction)
.post("/", addTransaction)

export default transaction