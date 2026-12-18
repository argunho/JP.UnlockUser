export const Tips = [
    {
        primary: "Exakt matchning",
        secondary: "Markerad kryssruta: görs en exakt matchning av namn, efternamn eller användarnamn.\nEj markerad kryssruta: systemet söker  efter alla poster där namn, efternamn eller användarnamn innehåller den angivan sökordet.",
        value: "match"
    },
    {
        primary: "Resultat",
        secondary: "Resultatet kan bli från 0 till flera hittade användare beroende på sökord och sökalternativ.",
        value: ""
    }
]

export const AllTips = [...Tips, ...[
    {
        primary: "Användare",
        secondary: "Det här alternativet är till för att söka efter en specifik användare. Välj rätt sökalternativ nedan för att få förväntad resultat.",
        value: "user"
    },
    {
        primary: "Klass elever",
        secondary: "Det här alternativet är till för att söka efter alla elever i en specifik klass med klass- och skolnamn.",
        value: "students"
    }
]]

// Help texts (password)
export const PasswordTips = (length) => [
    {
        primary: length === 12 ? "Anställda" : "Elever",
        secondary: "* Minst en stor bokstav, ej <b>Ö, Ä, Å</b></br>" +
            "* Minst en liten liten bokstav, ej <b>ö, ä, å</b></br>" +
            "* Minst en siffra</br>" +
            "* Minst " + length + " tecken långt</br>" +
            `${(length === 12) ? "* Minst en specialtecken, exempelvis !@?$&#^%*-,;._" : "* Ingen specialtecken"}`
    }
]

export const Messages = {
    info: {
        color: "info",
        msg: `Sök efter en anställd eller student för att kontrollera om {name} har behörighet att ändra den valda personens lösenord.`
    },
    success: {
        color: "success",
        msg: "{name} har behörighet att ändra lösenord  till den valda personen."
    },
    forbid: {
        color: "warning",
        msg: "Administratörer får inte ändra lösenord för andra administratörer."
    },
    warning: {
        color: "warning",
        msg: "{name} saknar behörigheter att ändra lösenord till den valda personen."
    },
    error: {
        color: "warning",
        msg: "{name} tillhör inte gruppen {group} för lösenordshantering."
    },
    none: {
        color: "warning",
        msg: "Den valda personen hittades inte."
    },
    same: {
        color: "warning",
        msg: "Den valda personen och {name}, samma personen."
    },
    noPermission: {
        color: "disabled",
        msg: "{name} saknar behörighet att ändra lösenord för någon annan person."
    }
}