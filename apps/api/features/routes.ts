import {Hono} from "hono"
import { getTransaction } from "./transactions/transaction.routes";

const transaction = new Hono()
.get("/", getTransaction)

export default transaction