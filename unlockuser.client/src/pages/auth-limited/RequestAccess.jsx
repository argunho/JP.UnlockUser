// start: 2026-12-07
import { useState, use, useEffect } from 'react'; // 2026-12-07

// Installed
import { Checkbox, FormGroup, FormControlLabel, FormControl, FormLabel, Paper } from '@mui/material'; // 2026-12-07

// Components
import Message from '../../components/blocks/Message';

// Functions
import { DecodedClaims } from "../../functions/DecodedToken";

// Storage
import { FetchContext } from '../../storage/FetchContext';

// Css
import "./../../assets/css/unauthorized.css";
import FormButtons from '../../components/forms/FormButtons';

// Groups the user can ask access for
const groups = [
  { value: "Personal", label: "Personal", description: "Hantera konton för anställda (lås upp konto, återställ lösenord)." },
  { value: "Studenter", label: "Studenter", description: "Hantera konton för elever/studenter (lås upp konto, återställ lösenord)." }
];

// Page for an authenticated user without permissions: lets them send an access request to their manager
function RequestAccess() {

  const claims = DecodedClaims();
  const { fetchData, pending, response, handleResponse } = use(FetchContext);
  const [selected, setSelected] = useState([]); // 2026-12-07 - list of chosen groups
  const [pendingGroups, setPendingGroups] = useState([]); // 2026-12-07 - groups already requested, waiting for the manager
  const [openCase, setOpenCase] = useState(null); // 2026-12-07 - approved request with an open Topdesk case

  // Manager claim may be a distinguished name ("CN=Name,OU=..."), show only the name
  const manager = claims?.manager?.match(/^CN=([^,]+)/i)?.[1] ?? claims?.manager;

  // start: 2026-12-07 - load groups the user has already requested
  useEffect(() => {
    async function loadPending() {
      const res = await fetchData({ api: "access/pending", action: "return" });
      if (Array.isArray(res)) setPendingGroups(res);

      // start: 2026-12-07 - open Topdesk case blocks new requests
      const caseRes = await fetchData({ api: "access/case", action: "return" });
      if (caseRes?.open) setOpenCase(caseRes);
      // end
    }
    loadPending();
  }, [fetchData]);

  const isPending = (value) => pendingGroups.some(x => x.toLowerCase() === value.toLowerCase());
  const allPending = groups.every(x => isPending(x.value));
  // end

  // start: 2026-12-07
  function onToggle(value) {
    if (isPending(value)) return; // 2026-12-07
    setSelected(prev => prev.includes(value) ? prev.filter(x => x !== value) : [...prev, value]);
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (selected.length === 0) return;
    // start: 2026-12-07 - sent groups can not be requested again until the manager has decided
    const success = await fetchData({ api: "access/request", method: "post", data: { groups: selected }, action: "success" });
    if (success) {
      setPendingGroups(prev => [...prev, ...selected]);
      setSelected([]);
    }
    // end
  }
  // end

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

        {/* Request form */}
        <form onSubmit={onSubmit} className="w-100" style={{ marginTop: "20px" }}>
          <FormControl component="fieldset" disabled={pending || !!openCase}> {/* 2026-12-07 */}
            {/* start: 2026-12-07 - checkboxes, one or several groups */}
            <FormLabel component="legend">Välj en eller flera behörigheter du vill ansöka om</FormLabel>
            <FormGroup>
              {groups.map(item => (
                <FormControlLabel
                  key={item.value}
                  control={<Checkbox
                    name="groups"
                    value={item.value}
                    checked={selected.includes(item.value) || isPending(item.value)} // 2026-12-07
                    disabled={isPending(item.value) || !!openCase || pending} // 2026-12-07 - explicit prop overrides the fieldset's disabled
                    onChange={() => onToggle(item.value)} />}
                  label={<span><b>{item.label}</b> – {item.description}{isPending(item.value) && <i> (ansökan skickad, väntar på chefens beslut)</i>}</span>} // 2026-12-07
                />
              ))}
            </FormGroup>
            {/* end */}
          </FormControl>

          {/* start: 2026-12-07 */}
          {openCase && <Message
            res={{
              color: "info",
              msg: `Du har ett pågående ärende hos IT-avdelningen${openCase.caseNumber ? ` (ärendenummer <b>${openCase.caseNumber}</b>)` : ""}`
                + `${openCase.approvedGroups?.length > 0 ? ` om behörighet för <b>${openCase.approvedGroups.join(", ")}</b>` : ""}, som din chef har godkänt.
`
                + "Du kan inte skicka en ny ansökan förrän ärendet är avslutat."
            }}
            close={false} />}
          {!openCase && allPending && <p><i>Du har redan skickat ansökan om alla behörigheter. Du får ett mejl när din chef har fattat beslut.</i></p>}
          {/* end */}

          {/* Response message */}
          {response && <Message res={response} cancel={() => handleResponse()} />}


          {/* Form buttons */}
          <FormButtons
            label="Skicka ansökan"
            disabled={selected.length === 0 || pending || allPending || !!openCase} // 2026-12-07
            loading={pending}
            props={{ variant: "contained", color: "primary" }}
          />

        </form>
      </Paper>
    </div>
  )
}

export default RequestAccess
// end
