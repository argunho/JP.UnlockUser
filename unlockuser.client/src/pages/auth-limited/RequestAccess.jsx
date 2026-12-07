// start: 2026-12-07
import { useState, use, useEffect } from 'react'; // 2026-12-07

// Installed
import { Button, Checkbox, FormGroup, FormControlLabel, FormControl, FormLabel, Paper, CircularProgress } from '@mui/material'; // 2026-12-07
import { Send } from '@mui/icons-material';

// Components
import Message from '../../components/blocks/Message';

// Functions
import { DecodedClaims } from "../../functions/DecodedToken";

// Storage
import { FetchContext } from '../../storage/FetchContext';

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

  // Manager claim may be a distinguished name ("CN=Name,OU=..."), show only the name
  const manager = claims?.manager?.match(/^CN=([^,]+)/i)?.[1] ?? claims?.manager;

  // start: 2026-12-07 - load groups the user has already requested
  useEffect(() => {
    async function loadPending() {
      const res = await fetchData({ api: "access/pending", action: "return" });
      if (Array.isArray(res)) setPendingGroups(res);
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

  async function onClose() {
    handleResponse();
    console.log(response)
  }

  return (
    <div className="container d-column jc-start fade-in-slow">
      <Paper variant="outlined" className="request-access-wrapper d-column jc-center ai-start" sx={{ padding: "30px 40px", maxWidth: "700px", margin: "40px auto", width: "100%" }}>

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
          <FormControl component="fieldset" disabled={pending}>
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
                    disabled={isPending(item.value)} // 2026-12-07
                    onChange={() => onToggle(item.value)} />}
                  label={<span><b>{item.label}</b> – {item.description}{isPending(item.value) && <i> (ansökan skickad, väntar på chefens beslut)</i>}</span>} // 2026-12-07
                />
              ))}
            </FormGroup>
            {/* end */}
          </FormControl>

          {/* start: 2026-12-07 */}
          {allPending && <p><i>Du har redan skickat ansökan om alla behörigheter. Du får ett mejl när din chef har fattat beslut.</i></p>}
          {/* end */}

          {/* Response message */}
          {response && <Message res={response} cancel={onClose} />}

          <div className="d-row jc-end w-100" style={{ marginTop: "20px" }}>
            <Button
              type="submit"
              variant="contained"
              color="primary"
              disabled={selected.length === 0 || pending || allPending} // 2026-12-07
              endIcon={pending ? <CircularProgress size={18} color="inherit" /> : <Send />}>
              Skicka ansökan
            </Button>
          </div>
        </form>
      </Paper>
    </div>
  )
}

export default RequestAccess
// end
