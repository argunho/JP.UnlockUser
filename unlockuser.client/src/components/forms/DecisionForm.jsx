// start: 2026-12-23 16:40
import { useState, use, useEffect } from 'react';

// Installed
import { Checkbox, FormControlLabel, FormGroup, FormLabel, TextField, Autocomplete } from '@mui/material';

// Components
import Message from '../blocks/Message';
import FormButtons from './FormButtons';
import LinearLoading from './../blocks/LinearLoading';

// Services
import { ApiRequest } from '../../services/ApiRequest';

// Storage
import { FetchContext } from '../../storage/FetchContext';


// Form for a logged in manager (Overview of an own employee without permissions):
// the manager chooses the permissions as on the AccessDecision page. The request is saved as approved
// by the manager and a Topdesk case is created for the IT department, which grants it on the AccessGrant page.
function DecisionForm({ username }) {

    const { fetchData, pending, response, handleResponse } = use(FetchContext);

    const [data, setData] = useState(null);
    const [approved, setApproved] = useState([]);
    const [allEmployees, setAllEmployees] = useState(false);
    const [offices, setOffices] = useState([]);
    const [schools, setSchools] = useState([]);
    const [sent, setSent] = useState(false);

    useEffect(() => {
        async function load() {
            const res = await ApiRequest(`access/manager/${username}`);
            setData(res ?? { color: "error", msg: "Uppgifterna kunde inte hämtas." });
        }
        if (username) load();
    }, [username]);

    const personal = approved.includes("Personal");
    const students = approved.includes("Studenter");
    const scopeMissing = (personal && !allEmployees && offices.length === 0) || (students && schools.length === 0);

    function onToggle(group) {
        setApproved(prev => prev.includes(group) ? prev.filter(x => x !== group) : [...prev, group]);
    }

    async function onSubmit(e) {
        e.preventDefault();
        const success = await fetchData({
            api: `access/manager/${username}`,
            method: "post",
            data: {
                approvedGroups: approved,
                allEmployees: personal && allEmployees,
                offices: personal ? offices : [],
                schools: students ? schools : []
            },
            action: "success"
        });
        if (success) setSent(true);
    }

    if (!data)
        return <LinearLoading size={24} loading="progress" styles={{ marginTop: "auto", position: "none" }} />;

    // Not the manager's employee, or the data could not be loaded
    if (data?.msg)
        return <Message res={data} close={false} />;

    // An approved request is already waiting for the IT department
    if (data?.open)
        return <Message res={{ color: "info", msg: `${data.displayName} har redan ett pågående ärende hos IT-avdelningen${data.caseNumber ? ` (ärendenummer <b>${data.caseNumber}</b>)` : ""}.` }} close={false} />;

    return (
        <form onSubmit={onSubmit} className="w-100">
            <p>
                <b>{data.displayName}</b> saknar behörighet i Unlock User. Markera de behörigheter du vill att medarbetaren ska få.
                Ett ärende skapas hos IT-avdelningen, som sedan lägger upp behörigheten. Medarbetaren får ett mejl.
            </p>

            <FormLabel component="legend">Ansök om behörighet för</FormLabel>
            <FormGroup>
                {data.groups?.map(group => (
                    <div key={group} className="w-100">
                        <FormControlLabel
                            disabled={pending || sent}
                            control={<Checkbox checked={approved.includes(group)} onChange={() => onToggle(group)} />}
                            label={<b>{group}</b>}
                        />

                        {/* Personal: all employees and/or offices */}
                        {group === "Personal" && personal && <div className="d-column ai-start w-100" style={{ paddingLeft: "32px", marginBottom: "10px" }}>
                            <FormControlLabel
                                disabled={pending || sent}
                                control={<Checkbox checked={allEmployees} onChange={() => setAllEmployees(prev => !prev)} />}
                                label="Alla mina medarbetare"
                            />
                            <Autocomplete
                                multiple
                                fullWidth
                                disableCloseOnSelect
                                options={data.offices ?? []}
                                value={offices}
                                disabled={pending || sent}
                                onChange={(e, value) => setOffices(value)}
                                renderInput={(params) => <TextField {...params}
                                    label="Arbetsplatser"
                                    helperText={(data.offices?.length ?? 0) > 0 ? "Välj en eller flera arbetsplatser i din förvaltning." : "Inga arbetsplatser hittades för din förvaltning."} />}
                            />
                        </div>}

                        {/* Studenter: schools */}
                        {group === "Studenter" && students && <div className="w-100" style={{ paddingLeft: "32px", marginBottom: "10px" }}>
                            <Autocomplete
                                multiple
                                fullWidth
                                disableCloseOnSelect
                                options={data.schools ?? []}
                                value={schools}
                                disabled={pending || sent}
                                onChange={(e, value) => setSchools(value)}
                                renderInput={(params) => <TextField {...params}
                                    label="Skolor"
                                    helperText="Välj en eller flera skolor." />}
                            />
                        </div>}
                    </div>
                ))}
            </FormGroup>

            {/* Response message */}
            {response && <Message res={response} cancel={() => handleResponse()} styles={{ marginTop: "20px" }} />}

            {/* Form buttons */}
            {!sent && <FormButtons
                label="Skicka ansökan"
                disabled={pending || approved.length === 0 || scopeMissing}
                loading={pending}
                confirmable={true}
                props={{ variant: "contained", color: "primary" }} />}
        </form>
    )
}

export default DecisionForm;
// end
