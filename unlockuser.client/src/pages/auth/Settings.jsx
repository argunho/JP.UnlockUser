// start: 2026-12-22 16:10
import { use, useState, useEffect } from 'react'; // 2026-12-23 14:00 - useState, 2026-12-23 18:20 - useEffect

// Installed
import { TextField, Autocomplete, FormControlLabel, FormControl, InputLabel, Checkbox, Tabs, Tab, Paper, Typography } from '@mui/material'; // 2026-12-28 14:45 - Paper, Typography (the compare result) // 2026-12-28 11:30 - the form style of the other forms (FormControl, InputLabel), no Paper/Button/icons

// Components
import TabPanel from '../../components/blocks/TabPanel';
import Message from '../../components/blocks/Message';
import FormButtons from '../../components/forms/FormButtons'; // 2026-12-28 11:30

// Storage
import { FetchContext } from '../../storage/FetchContext';

// Services
import { ApiRequest } from '../../services/ApiRequest'; // 2026-12-23 18:20

// Functions
import { Claim } from '../../functions/DecodedToken'; // 2026-12-23 14:30

// Settings: tools for the develop team, request to api/develop/students/compare

const tabs = ["Jämför studenter", "Uppdatera studenter", "Grupp", "Ändra attribut", "Lås upp"]; // 2026-12-28 11:10 - the same order as the forms // 2026-12-28 11:30 - the shared row sizes removed, the fields are in a column
function Settings() {

    const { fetchData, pending, response, handleResponse } = use(FetchContext);
    const [tab, setTab] = useState(0); // 2026-12-28 11:10 - the shown form

    // The counts are shown on the page (2026-12-28 14:45) // 2026-12-23 19:50 - the console.log of the response was removed
    // start: 2026-12-28 14:45 - the result is shown on the page: the number of students in AD and in Google
    const [compareResult, setCompareResult] = useState(null);

    async function onCompare() {
        setCompareResult(null);
        const res = await fetchData({ api: "develop/students/compare", method: "post", action: "return" }); // 2026-12-23 19:50
        if (res?.msg)
            setCompareResult({ error: res });
        else if (res)
            setCompareResult({ adCount: res.adCount ?? 0, googleCount: res.googleCount ?? 0 });
    }
    // end

    // start: 2026-12-23 14:00
    // Update students in AD (extensionAttribute9 from EduCloud), api/develop/students/update
    const [credentials, setCredentials] = useState({ username: Claim("username") ?? "", password: "" }); // 2026-12-23 14:30 - username of the logged in user, the password is never kept

    async function onUpdate() {
        await fetchData({ api: "develop/students/update", method: "post", data: credentials });
        setCredentials(previous => ({ ...previous, password: "" }));
    }
    // end

    // start: 2026-12-23 17:50
    // Add or remove a user (member) in an AD group, api/develop/group/membership // 2026-12-23 20:30 - add or remove
    // Written with the logged in user's own credentials, as the students update; the password is never kept
    const [membership, setMembership] = useState({ groupName: "", member: "", username: Claim("username") ?? "", password: "", remove: false }); // 2026-12-23 20:30 - remove

    async function onAddToGroup() {
        await fetchData({ api: "develop/group/membership", method: "post", data: membership }); // 2026-12-23 20:30
        setMembership(previous => ({ ...previous, password: "" }));
    }
    // end

    // start: 2026-12-23 20:30
    // Change one AD attribute (e.g. mail) of an employee, api/develop/user/attribute; an empty value clears it
    const [attribute, setAttribute] = useState({ member: "", container: "Kommun", attribute: "", value: "", username: Claim("username") ?? "", password: "" }); // 2026-12-28 10:40 - container (OU, the domain part is added on the server), 2026-12-28 10:50 - only the OU name, Kommun by default

    async function onUpdateAttribute() {
        await fetchData({ api: "develop/user/attribute", method: "post", data: attribute });
        setAttribute(previous => ({ ...previous, password: "" }));
    }
    // end

    // start: 2026-12-23 22:00
    // Unlock an employee only if the account is locked, api/develop/user/unlock; the password is never kept
    const [unlock, setUnlock] = useState({ member: "", username: Claim("username") ?? "", password: "" });

    async function onUnlock() {
        await fetchData({ api: "develop/user/unlock", method: "post", data: unlock });
        setUnlock(previous => ({ ...previous, password: "" }));
    }

    // The same employee dropdown in all blocks // 2026-12-23 22:00
    // start: 2026-12-23 21:15 - a typed username (string) or a chosen user from the list ({ id, primary, secondary })
    const OptionLabel = (option) => typeof option === "string" ? option : option?.primary ?? "";
    const MemberValue = (value) => typeof value === "string" ? value.trim() : value?.id ?? "";
    // end
    function UserOption(props, option) {
        const { key, ...rest } = props;
        return <li key={`${option.id ?? key}`} {...rest}>
            <span className="d-row jc-between w-100">{option.primary} <span className="secondary-span">{option.secondary}</span></span>
        </li>;
    }
    // end

    // start: 2026-12-23 18:20
    // Dropdown lists: the app's AD groups and the employees, api/develop/group/options
    const [options, setOptions] = useState({ groups: [], users: [] });

    useEffect(() => {
        async function loadOptions() {
            const res = await ApiRequest("develop/group/options");
            setOptions({ groups: res?.groups ?? [], users: res?.users ?? [] });
        }
        loadOptions();
    }, []);
    // end

    // start: 2026-12-28 11:30 - forms in the same style as the other forms (form-manual, full width fields, FormButtons)
    function onFormSubmit(e, action) {
        e.preventDefault();
        action();
    }

    // The employee field, the same in all forms: a user from the list or a typed username
    // Called as a function, not as <UserField />: a component made inside Settings would lose the focus on every key
    function userField(value, onChange) {
        return <FormControl fullWidth>
            <Autocomplete freeSolo disabled={pending}
                options={options.users}
                value={options.users.find(x => x.id === value) ?? (value || null)}
                getOptionLabel={OptionLabel}
                isOptionEqualToValue={(option, item) => option?.id === (item?.id ?? item)}
                onChange={(e, item) => onChange(MemberValue(item))}
                onInputChange={(e, input, reason) => reason === "input" && onChange(input.trim())}
                renderOption={UserOption}
                renderInput={(params) => <TextField {...params} label="Användare" className="field w-100" required />} />
        </FormControl>;
    }

    // Username and password of the logged in user, the same in all forms that write to AD
    function credentialFields(model, setModel) {
        return <>
            <TextField label="Användarnamn" autoComplete="off" disabled={pending} required className="field w-100"
                value={model.username} onChange={(e) => setModel({ ...model, username: e.target.value })} />
            <TextField label="Lösenord" type="password" autoComplete="new-password" disabled={pending} required className="field w-100"
                value={model.password} onChange={(e) => setModel({ ...model, password: e.target.value })} />
        </>;
    }

    return (
        <>
            {/* Tab menu */}
            <TabPanel primary="Inställningar" secondary="Verktyg för utvecklare" />

            {/* One form at a time, chosen by its tab */}
            <Tabs value={tab} variant="scrollable" scrollButtons="auto" sx={{ borderBottom: 1, borderColor: "divider" }}
                onChange={(e, value) => { setTab(value); if (response) handleResponse(); }}>
                {tabs.map((label, ind) => <Tab key={ind} label={label} disabled={pending} />)}
            </Tabs>

            {response && <Message res={response} cancel={() => handleResponse()} />}

            {/* Compare students in AD and Google */}
            {tab === 0 && <form className="form-manual fade-in" onSubmit={(e) => onFormSubmit(e, onCompare)}>
                <InputLabel sx={{ mb: 3 }}>Alla studenter i AD mot sparade studenter från Google</InputLabel>
                <FormButtons label="Jämför" loading={pending} disabled={pending} />

                {/* start: 2026-12-28 14:45 - the compare result */}
                {compareResult?.error && <Message res={compareResult.error} close={false} />}
                {compareResult && !compareResult.error && <div className="d-row jc-start w-100" style={{ gap: "16px", marginTop: "20px" }}>
                    {[
                        { label: "Studenter från Google", value: compareResult.googleCount },
                        { label: "Studenter från AD", value: compareResult.adCount },
                        { label: "Skillnad", value: Math.abs(compareResult.adCount - compareResult.googleCount) }
                    ].map(item => <Paper key={item.label} variant="outlined" sx={{ p: 2, minWidth: "170px", textAlign: "center" }}>
                        <Typography variant="h4" color="primary">{item.value}</Typography>
                        <Typography variant="body2" color="text.secondary">{item.label}</Typography>
                    </Paper>)}
                </div>}
                {/* end */}
            </form>}

            {/* Update students in AD from EduCloud */}
            {tab === 1 && <form className="form-manual fade-in" onSubmit={(e) => onFormSubmit(e, onUpdate)}>
                <InputLabel sx={{ mb: 3 }}>E-post från EduCloud till extensionAttribute9 i AD</InputLabel>
                {credentialFields(credentials, setCredentials)}
                <FormButtons label="Uppdatera" loading={pending} confirmable={true}
                    disabled={pending || !credentials.username || !credentials.password} />
            </form>}

            {/* Add or remove a user in an AD group */}
            {tab === 2 && <form className="form-manual fade-in" onSubmit={(e) => onFormSubmit(e, onAddToGroup)}>
                <InputLabel sx={{ mb: 3 }}>{membership.remove ? "Ta bort en användare från en grupp i AD" : "Lägg till en användare i en grupp i AD"}</InputLabel>
                <FormControlLabel label="Ta bort från gruppen" disabled={pending}
                    control={<Checkbox checked={membership.remove} onChange={(e) => setMembership({ ...membership, remove: e.target.checked })} />} />
                <FormControl fullWidth>
                    <Autocomplete disabled={pending}
                        options={options.groups}
                        value={membership.groupName || null}
                        onChange={(e, value) => setMembership({ ...membership, groupName: value ?? "" })}
                        renderInput={(params) => <TextField {...params} label="Gruppnamn" className="field w-100" required />} />
                </FormControl>
                {userField(membership.member, (member) => setMembership({ ...membership, member }))}
                {credentialFields(membership, setMembership)}
                <FormButtons label={membership.remove ? "Ta bort" : "Lägg till"} loading={pending} confirmable={true}
                    disabled={pending || !membership.groupName || !membership.member || !membership.username || !membership.password} />
            </form>}

            {/* Change an AD attribute of an employee */}
            {tab === 3 && <form className="form-manual fade-in" onSubmit={(e) => onFormSubmit(e, onUpdateAttribute)}>
                <InputLabel sx={{ mb: 3 }}>Ändra ett attribut för en användare i AD, tomt värde rensar det</InputLabel>
                {userField(attribute.member, (member) => setAttribute({ ...attribute, member }))}
                <TextField label="OU" placeholder="Kommun" autoComplete="off" disabled={pending} className="field w-100"
                    helperText="Användaren söks i denna OU, tomt = Kommun"
                    value={attribute.container} onChange={(e) => setAttribute({ ...attribute, container: e.target.value })} />
                <TextField label="Attribut" placeholder="t.ex. mail" autoComplete="off" disabled={pending} required className="field w-100"
                    value={attribute.attribute} onChange={(e) => setAttribute({ ...attribute, attribute: e.target.value })} />
                <TextField label="Värde" autoComplete="off" disabled={pending} className="field w-100"
                    value={attribute.value} onChange={(e) => setAttribute({ ...attribute, value: e.target.value })} />
                {credentialFields(attribute, setAttribute)}
                <FormButtons label="Spara" loading={pending} confirmable={true}
                    disabled={pending || !attribute.member || !attribute.attribute || !attribute.username || !attribute.password} />
            </form>}

            {/* Unlock an employee if the account is locked */}
            {tab === 4 && <form className="form-manual fade-in" onSubmit={(e) => onFormSubmit(e, onUnlock)}>
                <InputLabel sx={{ mb: 3 }}>Lås upp kontot i AD om det är låst</InputLabel>
                {userField(unlock.member, (member) => setUnlock({ ...unlock, member }))}
                {credentialFields(unlock, setUnlock)}
                <FormButtons label="Lås upp" loading={pending} confirmable={true}
                    disabled={pending || !unlock.member || !unlock.username || !unlock.password} />
            </form>}
        </>
    )
    // end
}

export default Settings;
// end