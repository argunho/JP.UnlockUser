// start: 2026-12-23 16:40
import { useState, use, useEffect } from 'react';

// Installed
import { Checkbox, FormControlLabel, FormGroup, FormLabel, TextField, Autocomplete, InputAdornment, IconButton, CircularProgress } from '@mui/material'; // 2026-12-28 11:45 - InputAdornment, IconButton, CircularProgress
import { Send } from '@mui/icons-material'; // 2026-12-28 11:45

// Components
import Message from '../blocks/Message';
import FormButtons from './FormButtons';
import LinearLoading from './../blocks/LinearLoading';
import ModalForm from '../modals/ModalForm'; // 2026-12-28 11:45

// Services
import { ApiRequest } from '../../services/ApiRequest';

// Storage
import { FetchContext } from '../../storage/FetchContext';


// Form for a logged in manager (Overview of an own employee without permissions):
// the manager chooses the permissions as on the AccessDecision page. The request is saved as approved
// by the manager and a Topdesk case is created for the IT department, which grants it on the AccessGrant page.
// start: 2026-12-28 10:00
// self = true: the logged in manager applies for own permissions (Mina behörigheter), api/access/self,
// confirmed with the own password as on the AccessDecision page; the password is never kept
function DecisionForm({ username, self = false }) {
    const api = self ? "access/self" : `access/manager/${username}`;
    const [password, setPassword] = useState("");
    const [passwordModal, setPasswordModal] = useState(false); // 2026-12-28 11:45 - the password is asked in a modal after "Skicka ansökan"
    // end

    const { fetchData, pending, response, handleResponse } = use(FetchContext);

    const [data, setData] = useState(null);
    const [approved, setApproved] = useState([]);
    const [allEmployees, setAllEmployees] = useState(false);
    const [offices, setOffices] = useState([]);
    const [schools, setSchools] = useState([]);
    const [sent, setSent] = useState(false);

    useEffect(() => {
        async function load() {
            const res = await ApiRequest(api); // 2026-12-28 10:00
            setData(res ?? { color: "error", msg: "Uppgifterna kunde inte hämtas." });
        }
        if (username || self) load(); // 2026-12-28 10:00
    }, [api, username, self]); // 2026-12-28 10:00

    const personal = approved.includes("Personal");
    const students = approved.includes("Studenter");
    const scopeMissing = (personal && !allEmployees && offices.length === 0) || (students && schools.length === 0);

    function onToggle(group) {
        setApproved(prev => prev.includes(group) ? prev.filter(x => x !== group) : [...prev, group]);
    }

    // start: 2026-12-28 11:45 - own request: "Skicka ansökan" opens the password modal, the modal sends the request
    function onSubmit(e) {
        e.preventDefault();
        if (self) {
            if (response) handleResponse();
            setPasswordModal(true);
            return;
        }
        send();
    }

    function onCloseModal() {
        setPasswordModal(false);
        setPassword("");
        if (response) handleResponse();
    }
    // end

    async function send() { // 2026-12-28 11:45 - was the body of onSubmit
        if (self && !password) return; // 2026-12-28 11:45
        const success = await fetchData({
            api, // 2026-12-28 10:00
            method: "post",
            data: {
                approvedGroups: approved,
                allEmployees: personal && allEmployees,
                offices: personal ? offices : [],
                schools: students ? schools : [],
                ...(self ? { password } : {}) // 2026-12-28 10:00
            },
            action: "success"
        });
        setPassword(""); // 2026-12-28 10:00 - the password is never kept
        if (success) {
            setSent(true);
            setPasswordModal(false); // 2026-12-28 11:45
        }
    }

    if (!data) {
        return <LinearLoading
            size={24}
            loading="progress"
            styles={{
                marginTop: self ? "300px" : "auto",
                position: "none"
            }} />;
    }

    // Not the manager's employee, or the data could not be loaded
    if (data?.msg)
        return <Message res={data} close={false} />;

    // An approved request is already waiting for the IT department
    if (data?.open)
        return <Message res={{ color: "info", msg: `${self ? "Du" : data.displayName} har redan ett pågående ärende hos IT-avdelningen${data.caseNumber ? ` (ärendenummer <b>${data.caseNumber}</b>)` : ""}.` }} close={false} />; // 2026-12-28 10:00 - "Du" for the own request

    return (
        <form onSubmit={onSubmit} className="w-100">
            {/* start: 2026-12-28 10:00 - own request text */}
            {self ? <p>
                Markera de behörigheter du vill ansöka om för dig själv och bekräfta med ditt lösenord.
                Ett ärende skapas hos IT-avdelningen, som sedan lägger upp behörigheten. Du får en kopia via mejl.
            </p> : <p>
                <b>{data.displayName}</b> saknar behörighet i Unlock User. Markera de behörigheter du vill att medarbetaren ska få.
                Ett ärende skapas hos IT-avdelningen, som sedan lägger upp behörigheten. Medarbetaren får ett mejl.
            </p>}
            {/* end */}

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

            {/* start: 2026-12-28 11:45 - own request: the password in a modal (was a field under the form, 2026-12-28 10:00) */}
            {passwordModal && <ModalForm onClose={onCloseModal} label="Bekräfta med ditt lösenord">
                <TextField
                    fullWidth
                    autoFocus
                    label="Lösenord"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Ange lösenord ..."
                    disabled={pending}
                    value={password}
                    error={!!response && response?.color !== "success"}
                    helperText={response?.msg ?? "Ange ditt lösenord för att skicka ansökan."}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") {
                            e.preventDefault();
                            send();
                        }
                    }}
                    InputProps={{
                        endAdornment: <InputAdornment position="end">
                            <IconButton onClick={send} disabled={pending || !password}>
                                {pending ? <CircularProgress size={20} /> : <Send />}
                            </IconButton>
                        </InputAdornment>
                    }} />
            </ModalForm>}
            {/* end */}

            {/* Response message */}
            {response && !passwordModal && <Message res={response} cancel={() => handleResponse()} styles={{ marginTop: "20px" }} />} {/* 2026-12-28 11:45 - !passwordModal */}

            {/* Form buttons */}
            {!sent && <FormButtons
                label="Skicka ansökan"
                disabled={pending || approved.length === 0 || scopeMissing} // 2026-12-28 11:45 - the password is asked in the modal
                loading={pending}
                confirmable={true}
                props={{ variant: "contained", color: "primary" }} />}
        </form>
    )
}

export default DecisionForm;
// end
