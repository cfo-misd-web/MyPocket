import {Hono} from "hono"
import { addTransaction, deleteTransacton, getTransaction, updateTransaction } from "./transactions/transaction.routes";
import { requireAuth } from "../src/middleware/require_auth";

const transaction = new Hono()
.use(requireAuth)
.get("/", getTransaction)
.post("/", addTransaction)
.patch("/:id",updateTransaction)
.delete("/:id", deleteTransacton)

export default transaction