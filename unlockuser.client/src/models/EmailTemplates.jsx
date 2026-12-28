// start: 2026-12-28 14:30
// "Skicka mail" with "Urval": ready texts on how to apply for permissions in Unlock User.
// The same look as the system mails (blue #0069b4 headings and button).

const link = () => window.location.origin;
const button = (text) => `<p><a href="${link()}" style="display:inline-block;padding:10px 20px;background-color:#0069b4;color:#FFFFFF;text-decoration:none;border-radius:4px">${text}</a></p>`;
const heading = (text) => `<h3 style="color:#0069b4;margin:20px 0 8px 0">${text}</h3>`;
const footer = "<p>Har du frågor är du välkommen att kontakta IT-avdelningen.</p><p>Med vänliga hälsningar,<br>IT-avdelningen</p>";

export const EmailTemplates = [
    {
        id: "manager",
        label: "Mall: chef",
        subject: "Så ansöker du om behörighet i Unlock User",
        html: () => [
            "<p>Hej,</p>",
            "<p>Som chef kan du själv ansöka om behörighet i <b>Unlock User</b>, och du kan även ansöka om behörighet åt dina medarbetare.</p>",
            heading("Ansök om behörighet för dig själv"),
            "<ol>",
            "<li>Logga in i Unlock User med ditt vanliga konto (samma som till datorn).</li>",
            "<li>Öppna menyn uppe till höger och välj <b>Mina behörigheter</b>.</li>",
            "<li>Markera de behörigheter du behöver: <b>Personal</b> (välj <i>Alla mina medarbetare</i> eller en eller flera arbetsplatser) och/eller <b>Studenter</b> (välj skolor).</li>",
            "<li>Klicka på <b>Skicka ansökan</b>, bekräfta med <b>Ja</b> och ange ditt lösenord.</li>",
            "</ol>",
            "<p>Ett ärende skapas hos IT-avdelningen och du får en kopia av ansökan via mejl. Du får tillgång när IT-avdelningen har lagt upp behörigheten.</p>",
            heading("Ansök om behörighet åt en medarbetare"),
            "<ol>",
            "<li>Sök upp medarbetaren på startsidan och öppna översikten.</li>",
            "<li>Markera de behörigheter medarbetaren ska få och klicka på <b>Skicka ansökan</b>.</li>",
            "</ol>",
            "<p>Medarbetaren får ett mejl när ärendet har skapats hos IT-avdelningen.</p>",
            button("Öppna Unlock User"),
            footer
        ].join("")
    },
    {
        id: "employee",
        label: "Mall: anställd",
        subject: "Så ansöker du om behörighet i Unlock User",
        html: () => [
            "<p>Hej,</p>",
            "<p>Behöver du kunna låsa upp konton eller återställa lösenord för anställda eller elever? Då kan du ansöka om behörighet i <b>Unlock User</b>.</p>",
            heading("Så här ansöker du"),
            "<ol>",
            "<li>Logga in i Unlock User med ditt vanliga konto (samma som till datorn).</li>",
            "<li>Saknar du behörighet visas sidan <b>Ansök om behörighet</b>.</li>",
            "<li>Välj en eller flera behörigheter, <b>Personal</b> och/eller <b>Studenter</b>, och klicka på <b>Skicka ansökan</b>.</li>",
            "</ol>",
            heading("Vad händer sedan?"),
            "<ol>",
            "<li>Din chef får ett mejl och godkänner eller avslår ansökan.</li>",
            "<li>Om chefen godkänner skapas ett ärende hos IT-avdelningen, som lägger upp behörigheten.</li>",
            "<li>Du får en kopia av ansökan och ett mejl när din chef har fattat beslut.</li>",
            "</ol>",
            button("Öppna Unlock User"),
            footer
        ].join("")
    }
];
// end
