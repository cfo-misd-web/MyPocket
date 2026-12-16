import {Hono} from "hono"
import { getTransaction } from "./transaction.routes";

const transaction = new Hono()
.get("/", getTransaction)

export default transaction