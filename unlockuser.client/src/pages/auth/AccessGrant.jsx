// start: 2026-12-07
import { useState, use } from 'react';

// Installed
import { useLoaderData, useParams } from 'react-router-dom';
import { List, ListItem, ListItemIcon, Avatar, ListItemText, Tooltip } from '@mui/material';
import { Article, InfoOutlined } from '@mui/icons-material';

// Components
import TabPanel from '../../components/blocks/TabPanel';
import Message from '../../components/blocks/Message';
import FormButtons from '../../components/forms/FormButtons';

// Storage
import { FetchContext } from '../../storage/FetchContext';

// Functions
import { Initials } from './../../functions/Helpers';
import { FormControlLabel } from '@mui/material';
import { Checkbox } from '@mui/material';


// IT page, opened from an access request case in the Topdesk case list.
// Adds only the permissions the requester's manager approved: AD security group(s) + employees/offices/schools.
function AccessGrant() {

    const { id } = useParams();
    const loaded = useLoaderData();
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
        { label: "Användarnamn", value: request?.username },
        { label: "E-postadress", value: request?.email },
        { label: "Arbetsplats", value: request?.office },
        { label: "Ärendenummer", value: request?.caseNumber },
        { label: "Godkänd av chef", value: `${request?.managerName ?? ""}` },
    ];

    const initials = Initials(request?.displayName ?? request?.username ?? "");
    if (notFound)
        return <Message res={request?.msg ? request : { color: "warning", msg: "Ansökan finns inte eller har gått ut." }} close={false} />;

    return <>
        <TabPanel primary="Lägg upp godkända behörigheter" secondary={request?.caseNumber ? `Ärende nummer: ${request.caseNumber}` : null} />

        {/* Response message */}
        {response && <Message res={response} cancel={() => handleResponse()} styles={{ marginTop: "10px" }} />}

        <div className="d-row ai-stretch w-100 view-wrapper box-case">

            <section className="d-column jc-start ai-start w-100 box-primary">
                <div className="box-card-header d-row jc-start ai-center w-100">
                    <Avatar className="box-avatar" color="primary">
                        {initials}
                    </Avatar>
                    <div className="d-column ai-start">
                        <h2>{request?.displayName ?? request?.username}</h2>
                        <span className="box-subtitle">{request?.department}</span>
                    </div>
                </div>

                {/* Requester */}
                <List className="box-list" disablePadding>
                    {details.map(({ label, value, style, props }) => <ListItem
                        key={label}
                        disableGutters
                        {...props}
                    >
                        <ListItemIcon className="box-list-icon" style={style}>
                            <Article color="warning" />
                        </ListItemIcon>
                        <ListItemText primary={label} secondary={value} />
                    </ListItem>)}
                </List>
            </section>

            <section className="d-column jc-start ai-start box-secondary w-100">
                <p className="box-label d-row jc-between w-100">
                    {approvedGroups.length === 0 ? "Inga behörigheter är godkända." : "Lägg upp godkända behörigheter"}

                    <Tooltip title="Användaren läggs till i säkerhetsgruppen för varje godkänd behörighet och får behörigheterna ovan i Unlock User.
                                Ärendet i Topdesk stängs och användaren får ett mejl." classes={{
                            tooltip: "tooltip-white"
                        }} arrow>
                        <InfoOutlined color="info" />
                    </Tooltip>
                </p>

                {personal && <div className="w-100">
                    {request.approvedAllEmployees && <div className="w-100">
                        <p className="div-label">Alla medarbetare till chef:</p>
                        <FormControlLabel
                            className='checkbox'
                            control={<Checkbox
                                value={request.managerName}
                                name="manager"
                            />}
                            label={request.managerName} />
                    </div>}

                    {request.approvedOffices?.length > 0 && <div className="w-100">
                        <p className="div-label">Arbetsplatser:</p>
                        {request.approvedOffices.map(item => (
                            <FormControlLabel
                                key={item}
                                className='checkbox'
                                control={<Checkbox
                                    value={item}
                                    name="offices"
                                />}
                                label={item} />
                        ))}
                    </div>}
                </div>}



                {(students && request.approvedSchools?.length > 0) && <div className="w-100">
                    <p className="div-label">Studenter</p>
                    {request.approvedSchools.map(item => (
                        <FormControlLabel
                            key={item}
                            className='checkbox'
                            control={<Checkbox
                                value={item}
                                name="schools"
                            />}
                            label={item} />
                    ))}
                </div>}

                {request.rejectedGroups?.length > 0 && <p style={{ color: "#c62828" }}>Avslaget av chefen (läggs inte upp): <b>{request.rejectedGroups.join(", ")}</b></p>}

                {!granted && approvedGroups.length > 0 && <p>

                </p>}

                {granted && <Message res={{ color: "success", msg: `Behörigheterna har lagts upp ${formatDate(request.grantedDate)}${request.grantedBy ? ` av ${request.grantedBy}` : ""}.` }} close={false} />}



                {!granted && approvedGroups.length > 0 &&
                    <FormButtons
                        label="Lägg upp godkända behörigheter"
                        confirmable={true}
                        onSubmit={onGrant}
                        loading={pending}
                        disabled={pending}
                        props={{ variant: "contained", color: "warning" }} />}
            </section>
        </div>
    </>
}

export default AccessGrant;
// end
