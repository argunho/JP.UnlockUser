import { useActionState, use, useState, useEffect } from 'react';

// Installed
import { TextField, FormControl, InputLabel, Button, RadioGroup, Radio, FormControlLabel, Autocomplete } from '@mui/material'; // 2026-12-28 13:45 - RadioGroup, Radio, FormControlLabel, Autocomplete
import { CheckBox, CheckBoxOutlineBlank, Description } from '@mui/icons-material'; // 2026-12-28 14:30 - Description
import { useParams, useOutletContext } from 'react-router-dom';

// Components
import TabPanel from '../../components/blocks/TabPanel';
import Editor from '../../components/forms/Editor';
import FormButtons from '../../components/forms/FormButtons';
import Message from '../../components/blocks/Message';
import DropdownMenu from '../../components/lists/DropdownMenu';

// Functions
import { Capitalize } from '../../functions/Helpers'
import { Claim } from './../../functions/DecodedToken';;

// Storage
import { FetchContext } from '../../storage/FetchContext';

// Services
import { ApiRequest } from '../../services/ApiRequest';
import ModalSuccess from '../../components/modals/ModalSuccess';

// Models
import { EmailTemplates } from '../../models/EmailTemplates'; // 2026-12-28 14:30


function FormEmail() {
    const [groups, setGroups] = useState([]);
    const [sendCopy, setSendCopy] = useState(false);
    // start: 2026-12-28 13:45 - Urval: pick receivers by name from chefer, moderatorer or anställda
    const [emails, setEmails] = useState("");
    const [source, setSource] = useState("chefer");
    const [receivers, setReceivers] = useState([]);
    // end
    const [template, setTemplate] = useState(null); // 2026-12-28 14:30 - the chosen ready text: { id, subject, html }

    const email = Claim("email");
    
    const { fetchData, pending: buffering, success, response, handleResponse } = use(FetchContext);

    const { group } = useParams();
    const { loading } = useOutletContext();

    useEffect(() => {
        async function getGroups() {
            const res = await ApiRequest("catalog/groups");
            if (res && Array.isArray(res))
                setGroups(res);
        }

        if (groups?.length === 0)
            getGroups();
    }, []);

    // start: 2026-12-28 13:45 - the names and e-mail addresses of the chosen source
    useEffect(() => {
        async function getReceivers() {
            const res = await ApiRequest(`sendEmail/receivers/${source}`);
            setReceivers(Array.isArray(res) ? res : []);
        }

        if (group === "urval")
            getReceivers();
    }, [source, group]);

    // The chosen person's e-mail is added to the comma separated list, once
    function onPickReceiver(receiver) {
        if (!receiver?.email) return;
        const list = emails.split(",").map(x => x.trim()).filter(x => x);
        if (!list.some(x => x.toLowerCase() === receiver.email.toLowerCase()))
            list.push(receiver.email);
        setEmails(list.join(", "));
    }
    // end

    async function onSubmit(previous, fd) {
        if(!group)
            return;

        let data = {};
        let errors = [];

        fd.forEach((value, key) => {
            if (key !== "emails" && value.length < 3)
                errors.push(key);
            else
                data[key] = value;
        });

        if (errors?.length > 0) {
            return {
                errors: errors.reduce((obj, key) => ({ ...obj, [key]: true }), {}),
                data
            };
        }

        const value = fd.get("emails"); // 2026-12-28 13:45 - the field is called "emails", "copyTo" was always empty
        // start: 2026-12-28 14:15 - Urval: the addresses are the receivers (emails), otherwise the copy (copyTo) to the group
        const addresses = (value !== null && value?.length > 0) ? value?.split(",").map(x => x.trim()).filter(x => x) : [];
        const isSelection = group == "urval" || group == "ingen";
        const copyTo = isSelection ? [] : addresses;
        // end

        if (sendCopy)
            copyTo.push(email);

        data = {
            subject: data?.name,
            message: data?.html,
            copyTo: copyTo,
            emails: isSelection ? addresses : [], // 2026-12-28 14:15
            group: (group == "urval" || group == "ingen") ? null : group // 2026-12-28 13:20 - "Urval" instead of "Ingen": only the chosen addresses (13:30 - Urval, was Valfria)
        }

        // Request
        await fetchData({ api: "sendEmail", method: "post", data: data, action: "done" });
        return null;
    }

    function onClose(){
        handleResponse();
        setSendCopy(false);
        setEmails(""); // 2026-12-28 13:45
        setTemplate(null); // 2026-12-28 14:30
    }

    const [formState, formAction, pending] = useActionState(onSubmit, { errors: null });

    const disabled = pending || buffering || !group;
    const formModel = formState?.data;
    const errors = formState?.errors;

    return <>
        <TabPanel primary={`Skicka mail`} >
            {/* Choose group */}
            <DropdownMenu
                label="Behöriga anställda"
                list={["Alla", ...groups, "Urval"]} // 2026-12-28 13:20 - was "Ingen", 13:30 - Urval
                value={group ? Capitalize(group) : ""}
                link="/send/email/"
                disabled={pending || !groups} />
        </TabPanel>

        {/* Error message */}
        {response && <Message res={response} cancel={() => handleResponse()} />}
        {!group && <Message res={{ color: "info", msg: "Välj e-postmottagare från behöriga anställda!" }} />}

        {/* Form */}
        {!loading && <form key={group} className='form-manual fade-in' action={formAction}>

            {group && <>
                <InputLabel sx={{ mb: 3 }}>Mottagare: {Capitalize(group)}</InputLabel>

                {/* start: 2026-12-28 13:45 - Urval: search a person by name in chefer, moderatorer or anställda, the e-mail is added to the field */}
                {group == "urval" && <>
                    <RadioGroup row value={source} onChange={(e) => setSource(e.target.value)}>
                        <FormControlLabel value="chefer" control={<Radio />} label="Chefer" disabled={disabled} />
                        <FormControlLabel value="moderatorer" control={<Radio />} label="Moderatorer" disabled={disabled} />
                        <FormControlLabel value="anstallda" control={<Radio />} label="Anställda" disabled={disabled} />
                    </RadioGroup>
                    <FormControl fullWidth>
                        <Autocomplete
                            key={`${source}${emails}`}
                            options={receivers}
                            disabled={disabled}
                            getOptionLabel={(option) => option?.name ?? ""}
                            onChange={(e, value) => onPickReceiver(value)}
                            renderOption={(props, option) => {
                                const { key, ...rest } = props;
                                return <li key={`${option.email ?? key}`} {...rest}>
                                    <span className="d-row jc-between w-100">{option.name} <span className="secondary-span">{option.email}</span></span>
                                </li>;
                            }}
                            renderInput={(params) => <TextField {...params} label="Sök på namn" className="field w-100"
                                placeholder="Skriv namnet och välj personen ..." />} />
                    </FormControl>
                </>}
                {/* end */}

                <FormControl fullWidth>
                    <TextField
                        label={group == "urval" ? "E-post" : "Kopia"} // 2026-12-28 13:30 - Urval: the addresses are the receivers, not a copy
                        value={emails} // 2026-12-28 13:45 - controlled, the picked addresses are added
                        onChange={(e) => setEmails(e.target.value)} // 2026-12-28 13:45
                        name="emails"
                        placeholder="E-postadresser separerade med kommatecken ..."
                        disabled={disabled}
                        className="field w-100"
                    />
                </FormControl>
            </>}

            {/* start: 2026-12-28 14:30 - Urval: ready texts, the title and the text are put into the form and can be changed */}
            {group == "urval" && <div className="d-row jc-start w-100" style={{ gap: "10px", marginBottom: "20px" }}>
                {EmailTemplates.map(item => <Button key={item.id} variant={template?.id === item.id ? "contained" : "outlined"}
                    startIcon={<Description />} disabled={disabled}
                    onClick={() => setTemplate({ id: item.id, subject: item.subject, html: item.html() })}>
                    {item.label}
                </Button>)}
            </div>}
            {/* end */}

            <FormControl fullWidth style={{ marginBottom: "30px" }}>
                <TextField
                    key={template?.id ?? "title"} // 2026-12-28 14:30 - a new template sets a new title
                    label="Titel"
                    required={true}
                    defaultValue={formModel?.name ?? template?.subject} // 2026-12-28 14:30 - template
                    name="name"
                    placeholder="E-post titel ..."
                    disabled={disabled}
                    className="field w-100"
                    error={errors?.name}
                />
            </FormControl>

            {/* Text editor */}
            <Editor key={`${success.toString()}${template?.id ?? ""}`} name="html" required={true} disabled={disabled} defaultValue={formModel?.html ?? template?.html} /> {/* 2026-12-28 14:30 - template */}

            {/* Buttons */}
            <FormButtons loading={pending} disabled={disabled} confirmable={true}>
                <Button
                    startIcon={sendCopy ? <CheckBox /> : <CheckBoxOutlineBlank />}
                    onClick={() => setSendCopy((sendCopy) => !sendCopy)}>
                    Skicka mig en kopia
                </Button>
            </FormButtons>
        </form>}

        {/* Success modal */}
        {success && <ModalSuccess onClose={onClose} />}
    </>;
}

export default FormEmail;
