import { Hono } from "hono"
import { transactionData } from "./transaction.data"
import { defineHandler } from 'hono/handler'

export const getTransaction = defineHandler(async(c)=>{
    return transactionData
})