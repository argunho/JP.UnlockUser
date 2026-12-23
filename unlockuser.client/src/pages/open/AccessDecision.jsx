// start: 2026-12-07
import { useState, use, useEffect } from 'react';

// Installed
import { useLoaderData, useParams } from 'react-router-dom';
import { Checkbox, FormControlLabel, FormGroup, FormLabel, Paper, TextField, Autocomplete } from '@mui/material'; // 2026-12-07
// Components
import Message from '../../components/blocks/Message';
import Logotype from './../../components/blocks/Logotype';
import FormButtons from '../../components/forms/FormButtons';

// Services
import { ApiRequest } from '../../services/ApiRequest';

// Storage
import { FetchContext } from '../../storage/FetchContext';

// Page for the manager (link in the email): approve or reject each requested group.
// Approval requires the manager's password, it is validated on the server.
function AccessDecision() {

  const { id } = useParams();
  const loaded = useLoaderData();
  const { fetchData, pending, response, handleResponse } = use(FetchContext);

  const [request, setRequest] = useState(loaded);
  const [approved, setApproved] = useState([]); // 2026-12-07 - nothing is checked from start
  const [password, setPassword] = useState("");
  // start: 2026-12-07 - scope: Personal (all employees and/or offices), Studenter (schools)
  const [allEmployees, setAllEmployees] = useState(false);
  const [offices, setOffices] = useState([]);
  const [schools, setSchools] = useState([]);
  // end

  useEffect(() => {
    document.title = "UnlockUser | Ansökan om behörighet";
  }, []);

  const notFound = !request || !!request?.msg;
  const decided = request?.approved != null;
  const locked = !!request?.locked;

  // start: 2026-12-07 - an approved group needs its scope
  const personal = approved.includes("Personal");
  const students = approved.includes("Studenter");
  const scopeMissing = (personal && !allEmployees && offices.length === 0) || (students && schools.length === 0);
  // end

  function onToggle(group) {
    setApproved(prev => prev.includes(group) ? prev.filter(x => x !== group) : [...prev, group]);
  }

  async function onSubmit(e) {
    e.preventDefault();
    const success = await fetchData({
      api: `access/decision/${id}`,
      method: "post",
      data: {
        approvedGroups: approved,
        password: approved.length > 0 ? password : null,
        // start: 2026-12-07
        allEmployees: personal && allEmployees,
        offices: personal ? offices : [],
        schools: students ? schools : []
        // end
      },
      action: "success"
    });

    setPassword("");
    // Reload the request to show the saved decision or the lock
    const res = await ApiRequest(`access/decision/${id}`);
    if (res && !res.msg) setRequest(res);
    else if (success) setRequest(prev => ({ ...prev, approved: approved.length > 0 }));
  }

  const formatDate = (date) => date ? new Date(date).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" }) : "";

  const details = [
    { label: "Namn", value: request?.displayName },
    { label: "Användarnamn", value: request?.username },
    { label: "E-postadress", value: request?.email },
    { label: "Arbetsplats", value: request?.office },
    { label: "Avdelning", value: request?.department },
    { label: "Behörighet", value: request?.groups?.join(", ") },
    { label: "Skickad", value: formatDate(request?.date) }
  ];

  return (
    <div className="d-column jc-between ai-start w-100 fade-in">

      <Paper variant="outlined"
        className="d-column jc-center ai-start"
        sx={{
          padding: "30px 40px",
          maxWidth: "700px",
          margin: "40px auto",
          width: "100%"
        }}>

        <Logotype />

        <h1 className="ra-label">Ansökan om behörighet</h1>

        {/* Not found or expired */}
        {notFound && <Message res={request?.msg ? request : { color: "warning", msg: "Ansökan finns inte eller länken har gått ut." }} close={false} />}

        {!notFound && <>
          <p><b>{request.displayName}</b> ansöker om behörighet i Unlock User.</p>

          {/* Request details */}
          <table style={{ borderCollapse: "collapse", margin: "12px 0" }}>
            <tbody>
              {details.map(item => (
                <tr key={item.label}>
                  <td style={{ padding: "4px 16px 4px 0", color: "#6b7280" }}>{item.label}</td>
                  <td style={{ padding: "4px 0" }}><b>{item.value}</b></td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Already decided */}
          {decided && <div className="w-100">
            <p>Ansökan behandlades {formatDate(request.decisionDate)}.</p>
            {request.approvedGroups?.length > 0 && <p><b style={{ color: "#2e7d32" }}>Godkänd:</b> {request.approvedGroups.join(", ")}
              {request.caseNumber && <> (ärendenummer <b>{request.caseNumber}</b>)</>}</p>}
            {/* start: 2026-12-07 */}
            {request.approvedAllEmployees && <p><b>Personal:</b> alla medarbetare till {request.managerName}</p>}
            {request.approvedOffices?.length > 0 && <p><b>Personal, arbetsplatser:</b> {request.approvedOffices.join(", ")}</p>}
            {request.approvedSchools?.length > 0 && <p><b>Studenter, skolor:</b> {request.approvedSchools.join(", ")}</p>}
            {/* end */}
            {request.rejectedGroups?.length > 0 && <p><b style={{ color: "#c62828" }}>Avslagen:</b> {request.rejectedGroups.join(", ")}</p>}
          </div>}

          {/* Locked after too many wrong passwords */}
          {!decided && locked && <Message res={{ color: "error", msg: "Ansökan är spärrad efter för många felaktiga lösenordsförsök. Kontakta IT-avdelningen." }} close={false} />}

          {/* Decision form */}
          {!decided && !locked && <form onSubmit={onSubmit} className="w-100" style={{ marginTop: "10px" }}>
            <p>
              Markera de behörigheter du godkänner. Behörigheter som inte är markerade avslås.
              Om du godkänner skapas ett ärende hos IT-avdelningen, som sedan lägger upp behörigheten.
              Den sökande får ett mejl om ditt beslut.
            </p>

            <FormLabel component="legend">Godkänn behörighet för</FormLabel>
            <FormGroup>
              {request.groups?.map(group => (
                <div key={group} className="w-100">{/* 2026-12-07 */}
                  <FormControlLabel
                    disabled={pending}
                    control={<Checkbox checked={approved.includes(group)} onChange={() => onToggle(group)} />}
                    label={<span><b>{group}</b>{!approved.includes(group) && <i style={{ color: "#c62828" }}> – avslås</i>}</span>}
                  />

                  {/* start: 2026-12-07 - Personal: all employees and/or offices */}
                  {group === "Personal" && personal && <div className="d-column ai-start w-100" style={{ paddingLeft: "32px", marginBottom: "10px" }}>
                    <FormControlLabel
                      disabled={pending}
                      control={<Checkbox checked={allEmployees} onChange={() => setAllEmployees(prev => !prev)} />}
                      label="Godkänn för alla mina medarbetare"
                    />
                    {/* start: 2026-12-07 - offices are chosen from the list, as schools */}
                    <Autocomplete
                      multiple
                      fullWidth
                      disableCloseOnSelect
                      options={request.offices ?? []}
                      value={offices}
                      disabled={pending}
                      onChange={(e, value) => setOffices(value)}
                      renderInput={(params) => <TextField {...params}
                        label="Arbetsplatser"
                        helperText={(request.offices?.length ?? 0) > 0 ? "Välj en eller flera arbetsplatser i din förvaltning." : "Inga arbetsplatser hittades för din förvaltning."} />} // 2026-12-07
                    />
                    {/* end */}
                  </div>}

                  {/* Studenter: schools */}
                  {group === "Studenter" && students && <div className="w-100" style={{ paddingLeft: "32px", marginBottom: "10px" }}>
                    <Autocomplete
                      multiple
                      fullWidth
                      disableCloseOnSelect
                      options={request.schools ?? []}
                      value={schools}
                      disabled={pending}
                      onChange={(e, value) => setSchools(value)}
                      renderInput={(params) => <TextField {...params}
                        label="Skolor"
                        helperText="Välj en eller flera skolor." />}
                    />
                  </div>}
                  {/* end */}
                </div>
              ))}
            </FormGroup>

            {/* Password is required only to approve */}
            {approved.length > 0 && <TextField
              type="password"
              label="Ditt lösenord"
              helperText="Ange ditt lösenord (samma som när du loggar in på datorn) för att bekräfta godkännandet."
              value={password}
              onChange={e => setPassword(e.target.value)}
              disabled={pending}
              autoComplete="current-password"
              required
              fullWidth
              sx={{ marginTop: "20px" }} />}

            {/* Response message */}
            {response && <Message res={response} cancel={() => handleResponse()} styles={{ marginTop: "20px" }} />}

            {/* Form buttons */}
            <FormButtons
              label={approved.length === 0 ? "Avslå ansökan" : (approved.length < (request.groups?.length ?? 0) ? "Godkänn markerade" : "Godkänn ansökan")}
              disabled={pending || (approved.length > 0 && !password) || scopeMissing} // 2026-12-07
              pending={pending}
              confirmable={approved.length > 0}
              props={{ variant: "contained", color: "primary" }} />

          </form>}

          {/* Result after the decision */}
          {decided && response && <Message res={response} cancel={() => handleResponse()} />}
        </>}
      </Paper>
    </div>
  )
}

export default AccessDecision;
// end
