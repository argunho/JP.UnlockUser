// start: 2026-12-07
import { useState, use, useActionState } from 'react';

// Installed
import { useLoaderData, useParams } from 'react-router-dom';
import { List, ListItem, ListItemIcon, Avatar, ListItemText, Tooltip, FormControlLabel, Checkbox } from '@mui/material';
import { Article, InfoOutlined } from '@mui/icons-material';

// Components
import TabPanel from '../../components/blocks/TabPanel';
import Message from '../../components/blocks/Message';
import FormButtons from '../../components/forms/FormButtons';

// Storage
import { FetchContext } from '../../storage/FetchContext';

// Functions
import { Initials } from './../../functions/Helpers';


// IT page, opened from an access request case in the Topdesk case list.
// Adds only the permissions the requester's manager approved: AD security group(s) + employees/offices/schools.
function AccessGrant() {

    const { id } = useParams();
    const loaded = useLoaderData();
    const { fetchData, pending: loading, response, handleResponse } = use(FetchContext);

    const [request, setRequest] = useState(loaded);

    const notFound = !request || !!request?.msg;
    const granted = !!request?.grantedDate;
    const approvedGroups = request?.approvedGroups ?? [];
    const personal = approvedGroups.includes("Personal");
    const students = approvedGroups.includes("Studenter");

    const formatDate = (date) => date ? new Date(date).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" }) : "";


    const details = [
        { label: "Användarnamn", value: request?.username },
        { label: "E-postadress", value: request?.email },
        { label: "Arbetsplats", value: request?.office },
        { label: "Ärendenummer", value: request?.caseNumber },
        { label: "Godkänd av chef", value: `${request?.managerName ?? ""}` },
    ];

    const initials = Initials(request?.displayName ?? request?.username ?? "");

    async function onSubmit(previous, fd) {

        // start: 2026-12-18 - field names match AccessDecisionFormModel on the server
        let data = {
            allEmployees: fd.get("manager") !== null,
            offices: fd.getAll("offices"),
            schools: fd.getAll("schools"),
            approvedGroups: approvedGroups
        };
        // end

        const success = await fetchData({ api: `access/grant/${id}`, method: "post", data: data, action: "success" });
        if (success) {
            setRequest(prev => (
                {
                    ...prev,
                    grantedDate: new Date().toISOString()
                }
            ));
        }
    }

    // eslint-disable-next-line no-unused-vars
    const [formState, formAction, pending] = useActionState(onSubmit, { errors: null });

    // start: 2026-12-18 - early return after all hooks (rules of hooks)
    if (notFound)
        return <Message res={request?.msg ? request : { color: "warning", msg: "Ansökan finns inte eller har gått ut." }} close={false} />;
    // end


    return <>
        <TabPanel primary="Lägg upp godkända behörigheter" secondary={request?.caseNumber ? `Ärende nummer: ${request.caseNumber}` : null} />

        {/* Response message */}
        {response && <Message res={response} cancel={() => handleResponse()} styles={{ marginTop: "10px" }} />}

        <div className="d-row ai-stretch w-100 view-wrapper box-case">

            {/* Left section */}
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

            {/* Right section */}
            <section className="d-column jc-start ai-start box-secondary no-margin w-100">
                <p className="box-label d-row jc-between w-100">
                    {approvedGroups.length === 0 ? "Inga behörigheter är godkända." : "Lägg upp godkända behörigheter"}

                    <Tooltip title="Användaren läggs till i säkerhetsgruppen för varje godkänd behörighet och får behörigheterna ovan i Unlock User.
                                Ärendet i Topdesk stängs och användaren får ett mejl." classes={{
                            tooltip: "tooltip-white"
                        }} arrow>
                        <InfoOutlined color="info" />
                    </Tooltip>
                </p>

                <form className='w-100' action={formAction}>
                    {personal && <>
                        {request.approvedAllEmployees && <div className="w-100">
                            <p className="div-label">Alla medarbetare till chef</p>
                            <FormControlLabel
                                className='checkbox'
                                control={<Checkbox
                                    value={request.managerName}
                                    name="manager"
                                    defaultChecked // 2026-12-18
                                />}
                                label={request.managerName} />
                        </div>}

                        {request.approvedOffices?.length > 0 && <div className="w-100">
                            <p className="div-label">Arbetsplatser</p>
                            {request.approvedOffices.map(item => (
                                <FormControlLabel
                                    key={item}
                                    className='checkbox'
                                    control={<Checkbox
                                        value={item}
                                        name="offices"
                                        defaultChecked // 2026-12-18
                                    />}
                                    label={item} />
                            ))}
                        </div>}
                    </>}

                    {(students && request.approvedSchools?.length > 0) && <div className="w-100">
                        <p className="div-label">Studenter</p>
                        {request.approvedSchools.map(item => (
                            <FormControlLabel
                                key={item}
                                className='checkbox'
                                control={<Checkbox
                                    value={item}
                                    name="schools"
                                    defaultChecked // 2026-12-18
                                />}
                                label={item} />
                        ))}
                    </div>}

                    {request.rejectedGroups?.length > 0 && <p style={{ color: "#c62828" }}>Avslaget av chefen (läggs inte upp): <b>{request.rejectedGroups.join(", ")}</b></p>}

                    {!granted && approvedGroups.length > 0 && <p></p>}

                    {granted && <Message res={{ color: "success", msg: `Behörigheterna har lagts upp ${formatDate(request.grantedDate)}${request.grantedBy ? ` av ${request.grantedBy}` : ""}.` }} close={false} />}

                    {!granted && approvedGroups.length > 0 &&
                        <FormButtons
                            label="Lägg upp godkända behörigheter"
                            confirmable={true}
                            loading={loading || pending} // 2026-12-29 09:00 - || instead of ??: loading is false, not null, so pending was never used
                            disabled={loading || pending} // 2026-12-29 09:00
                            props={{ variant: "contained", color: "warning" }} />}
                </form>
            </section>
        </div>
    </>
}

export default AccessGrant;
// end
