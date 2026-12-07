// start: 2026-12-07
import { useState, use } from 'react';

// Installed
import { useLoaderData, useParams, useNavigate } from 'react-router-dom';
import { Button } from '@mui/material';
import { ArrowBack } from '@mui/icons-material';

// Components
import TabPanel from '../../components/blocks/TabPanel';
import Message from '../../components/blocks/Message';
import FormButtons from '../../components/forms/FormButtons';

// Storage
import { FetchContext } from '../../storage/FetchContext';

// IT page, opened from an access request case in the Topdesk case list.
// Adds only the permissions the requester's manager approved: AD security group(s) + employees/offices/schools.
function AccessGrant() {

  const { id } = useParams();
  const loaded = useLoaderData();
  const navigate = useNavigate();
  const { fetchData, pending, response, handleResponse } = use(FetchContext);

  const [request, setRequest] = useState(loaded);

  const notFound = !request || !!request?.msg;
  const granted = !!request?.grantedDate;
  const approvedGroups = request?.approvedGroups ?? [];
  const personal = approvedGroups.includes("Personal");
  const students = approvedGroups.includes("Studenter");

  const formatDate = (date) => date ? new Date(date).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" }) : "";

  async function onGrant() {
    const success = await fetchData({ api: `access/grant/${id}`, method: "post", action: "success" });
    if (success) setRequest(prev => ({ ...prev, grantedDate: new Date().toISOString() }));
  }

  const details = [
    { label: "Namn", value: request?.displayName },
    { label: "Användarnamn", value: request?.username },
    { label: "E-postadress", value: request?.email },
    { label: "Arbetsplats", value: request?.office },
    { label: "Avdelning", value: request?.department },
    { label: "Ärendenummer", value: request?.caseNumber },
    { label: "Godkänd av chef", value: `${request?.managerName ?? ""}, ${formatDate(request?.decisionDate)}` }
  ];

  return <>
    <TabPanel primary="Lägg upp godkända behörigheter" secondary={request?.caseNumber ? `Ärende nummer: ${request.caseNumber}` : null} />

    <div className="d-column ai-start w-100 fade-in" style={{ padding: "10px 0" }}>

      {notFound && <Message res={request?.msg ? request : { color: "warning", msg: "Ansökan finns inte eller har gått ut." }} close={false} />}

      {!notFound && <>
        {/* Requester */}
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

        {/* Only what the manager approved */}
        <h3>Behörigheter som chefen har godkänt</h3>
        {approvedGroups.length === 0 && <p>Inga behörigheter är godkända.</p>}

        {personal && <div className="w-100">
          <p><b>Personal</b></p>
          <ul>
            {request.approvedAllEmployees && <li>Alla medarbetare till chef <b>{request.managerName}</b></li>}
            {request.approvedOffices?.length > 0 && <li>Arbetsplatser: <b>{request.approvedOffices.join(", ")}</b></li>}
          </ul>
        </div>}

        {students && <div className="w-100">
          <p><b>Studenter</b></p>
          <ul>
            {request.approvedSchools?.length > 0 && <li>Skolor: <b>{request.approvedSchools.join(", ")}</b></li>}
          </ul>
        </div>}

        {request.rejectedGroups?.length > 0 && <p style={{ color: "#c62828" }}>Avslaget av chefen (läggs inte upp): <b>{request.rejectedGroups.join(", ")}</b></p>}

        {!granted && approvedGroups.length > 0 && <p>
          Användaren läggs till i säkerhetsgruppen för varje godkänd behörighet och får behörigheterna ovan i Unlock User.
          Ärendet i Topdesk stängs och användaren får ett mejl.
        </p>}

        {granted && <Message res={{ color: "success", msg: `Behörigheterna har lagts upp ${formatDate(request.grantedDate)}${request.grantedBy ? ` av ${request.grantedBy}` : ""}.` }} close={false} />}

        {/* Response message */}
        {response && <Message res={response} cancel={() => handleResponse()} styles={{ marginTop: "10px" }} />}

        <div className="d-row jc-between w-100" style={{ marginTop: "20px" }}>
          <Button variant="outlined" color="inherit" startIcon={<ArrowBack />} onClick={() => navigate("/topdesk/cases")}>
            Tillbaka
          </Button>

          {!granted && approvedGroups.length > 0 && <div className="w-mc">
            <FormButtons
              label="Lägg upp godkända behörigheter"
              confirmable={true}
              onSubmit={onGrant}
              loading={pending}
              disabled={pending}
              props={{ variant: "contained", color: "success" }} />
          </div>}
        </div>
      </>}
    </div>
  </>
}

export default AccessGrant;
// end
