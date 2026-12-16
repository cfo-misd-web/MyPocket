const isoString: string = new Date().toISOString();
export const transactionData = [{
    id: 1,
    amount: 500,
    type: "Income",
    note: "Fare",
    time: isoString,
}]