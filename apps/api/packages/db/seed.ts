import {auth} from "../../src/lib/auth"

async function main(){
    await auth.api.signUpEmail({
        body: {
            name: "Admin",
            email: "kncodera@cfo.gov.ph",
            password: "kncodera"
        }
    })
}
main()