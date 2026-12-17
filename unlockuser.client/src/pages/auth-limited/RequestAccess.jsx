// start: 2026-12-07
// Installed
import { Paper } from '@mui/material'; // 2026-12-07

// Components
import RequestForm from '../../components/forms/RequestForm';

// Functions
import { DecodedClaims } from "../../functions/DecodedToken";

// Css
import "./../../assets/css/unauthorized.css";

// Page for an authenticated user without permissions: lets them send an access request to their manager
function RequestAccess() {

  const claims = DecodedClaims();

  // Manager claim may be a distinguished name ("CN=Name,OU=..."), show only the name
  const manager = claims?.manager?.match(/^CN=([^,]+)/i)?.[1] ?? claims?.manager;

  return (
    <div className="container d-column jc-start fade-in-slow">
      <Paper variant="outlined" className="d-column jc-center ai-start request-access-wrapper">

        {/* Welcome text */}
        <h1>Välkommen{claims?.displayName ? `, ${claims.displayName}` : ""}!</h1>
        <p>
          Du är inloggad, men du har ännu inte behörighet att hantera användarkonton i den här tjänsten.
        </p>
        {/* start: 2026-12-07 */}
        <p><b>Så här går det till:</b></p>
        <ol>
          <li>Välj en eller flera behörigheter du behöver och klicka på <b>Skicka ansökan</b>.</li> {/* 2026-12-07 */}
          <li>
            Din chef{manager ? <> (<b>{manager}</b>)</> : ""} får ett mejl med information om vem som har skickat
            ansökan och vilken behörighet du ansöker om.
          </li>
          <li>
            Om din chef godkänner ansökan skapas ett ärende hos oss på IT-avdelningen, och vi lägger sedan
            upp behörigheten åt dig.
          </li>
          <li>
            Du får en kopia av ansökan till din e-post, och du får även ett mejl när din chef har godkänt
            eller avslagit ansökan.
          </li>
        </ol>
        {/* end */}

        <RequestForm /> {/* 2026-12-17 21:23 */}
      </Paper>
    </div>
  )
}

export default RequestAccess
// end
