import nodemailer from "nodemailer"

const transporter = nodemailer.createTransport({
    host: Bun.env.SMTP_HOST,
    port: 465,
    secure: true,
    auth:{
        user: Bun.env.SMTP_USER,
        pass: Bun.env.SMTP_PASS
    },
})

export async function sendSignInEmail(to:string, name: string) {
    const when = new Date().toLocaleString("en-PH", {
        timeZone: "Asia/Manila",
        dateStyle: "long",
        timeStyle: "short"
    })

    await transporter.sendMail({
        from: { name: "MyPocket", address: Bun.env.SMTP_USER!},
        to,
        subject: "Congrats Naka log in ka ng Kupal ka sa MyPocket",
        text: `Hi ${name}, \n\nYour MyPocket account was signed in to on ${when}. \n\nIf this wasn't you, change your password`
    })
}