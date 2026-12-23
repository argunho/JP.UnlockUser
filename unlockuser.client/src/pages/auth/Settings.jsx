// start: 2026-12-22 16:10
import { use, useState, useEffect } from 'react'; // 2026-12-23 14:00 - useState, 2026-12-23 18:20 - useEffect

// Installed
import { CompareArrows, Sync, Add, Remove, Save, LockOpen } from '@mui/icons-material'; // 2026-12-23 14:00 - Sync, 2026-12-23 17:50 - Add, 2026-12-23 20:30 - Remove, Save, 2026-12-23 22:00 - LockOpen
import { Button, CircularProgress, Typography, Paper, TextField, Autocomplete, FormControlLabel, Checkbox } from '@mui/material'; // 2026-12-23 14:00 - TextField, 2026-12-23 18:20 - Autocomplete, 2026-12-23 20:30 - FormControlLabel, Checkbox

// Components
import TabPanel from '../../components/blocks/TabPanel';
import Message from '../../components/blocks/Message';

// Storage
import { FetchContext } from '../../storage/FetchContext';

// Services
import { ApiRequest } from '../../services/ApiRequest'; // 2026-12-23 18:20

// Functions
import { Claim } from '../../functions/DecodedToken'; // 2026-12-23 14:30

// Settings: tools for the develop team, request to api/develop/students/compare

// start: 2026-12-23 18:00 - the same size for all fields and buttons, so the blocks look alike
const fieldSx = { width: "190px" };
const buttonSx = { width: "130px", height: "40px" }; // same width for all buttons, the height of a small field
const paperSx = { padding: "12px 20px", marginTop: "10px" };
const rowStyle = { gap: "10px" };
// end
function Settings() {

    const { fetchData, pending, response, handleResponse } = use(FetchContext);
    const [selected, setSelected] = useState(null); // 2026-12-23 14:00 - which button is pending

    // Nothing is shown on the page // 2026-12-23 19:50 - the console.log of the response was removed
    async function onCompare() {
        setSelected("compare"); // 2026-12-23 14:00
        await fetchData({ api: "develop/students/compare", method: "post", action: "return" }); // 2026-12-23 19:50
    }

    // start: 2026-12-23 14:00
    // Update students in AD (extensionAttribute9 from EduCloud), api/develop/students/update
    const [credentials, setCredentials] = useState({ username: Claim("username") ?? "", password: "" }); // 2026-12-23 14:30 - username of the logged in user, the password is never kept

    async function onUpdate() {
        setSelected("update");
        await fetchData({ api: "develop/students/update", method: "post", data: credentials });
        setCredentials(previous => ({ ...previous, password: "" }));
    }
    // end

    // start: 2026-12-23 17:50
    // Add or remove a user (member) in an AD group, api/develop/group/membership // 2026-12-23 20:30 - add or remove
    // Written with the logged in user's own credentials, as the students update; the password is never kept
    const [membership, setMembership] = useState({ groupName: "", member: "", username: Claim("username") ?? "", password: "", remove: false }); // 2026-12-23 20:30 - remove

    async function onAddToGroup() {
        setSelected("group");
        await fetchData({ api: "develop/group/membership", method: "post", data: membership }); // 2026-12-23 20:30
        setMembership(previous => ({ ...previous, password: "" }));
    }
    // end

    // start: 2026-12-23 20:30
    // Change one AD attribute (e.g. mail) of an employee, api/develop/user/attribute; an empty value clears it
    const [attribute, setAttribute] = useState({ member: "", attribute: "", value: "", username: Claim("username") ?? "", password: "" });

    async function onUpdateAttribute() {
        setSelected("attribute");
        await fetchData({ api: "develop/user/attribute", method: "post", data: attribute });
        setAttribute(previous => ({ ...previous, password: "" }));
    }
    // end

    // start: 2026-12-23 22:00
    // Unlock an employee only if the account is locked, api/develop/user/unlock; the password is never kept
    const [unlock, setUnlock] = useState({ member: "", username: Claim("username") ?? "", password: "" });

    async function onUnlock() {
        setSelected("unlock");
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

    return (
        <>
            {/* Tab menu */}
            <TabPanel primary="Inställningar" secondary="Verktyg för utvecklare" />

            {response && <Message res={response} cancel={() => handleResponse()} />}

            {/* Compare students in AD and Google */}
            <Paper variant="outlined" sx={paperSx}>
                <div className="d-row jc-between w-100">
                    <div>
                        <Typography variant="subtitle1">Jämför studenter</Typography>
                        <Typography variant="caption" color="text.secondary">Alla studenter i AD mot sparade studenter från Google</Typography>
                    </div>
                    <Button variant="outlined" color="primary" sx={buttonSx} disabled={pending} onClick={onCompare}
                        startIcon={(pending && selected === "compare") ? <CircularProgress size={16} /> : <CompareArrows />}> {/* 2026-12-23 14:00 - selected */}
                        Jämför
                    </Button>
                </div>
            </Paper>

            {/* start: 2026-12-23 14:00 */}
            {/* Update students in AD from EduCloud */}
            <Paper variant="outlined" sx={paperSx}>
                <div className="d-row jc-between w-100">
                    <div>
                        <Typography variant="subtitle1">Uppdatera studenter</Typography>
                        <Typography variant="caption" color="text.secondary">E-post från EduCloud till extensionAttribute9 i AD</Typography>
                    </div>
                    <div className="d-row" style={rowStyle}>
                        <TextField size="small" sx={fieldSx} label="Användarnamn" autoComplete="off" disabled={pending}
                            value={credentials.username} onChange={(e) => setCredentials({ ...credentials, username: e.target.value })} />
                        <TextField size="small" sx={fieldSx} label="Lösenord" type="password" autoComplete="new-password" disabled={pending}
                            value={credentials.password} onChange={(e) => setCredentials({ ...credentials, password: e.target.value })} />
                        <Button variant="outlined" color="primary" sx={buttonSx} onClick={onUpdate}
                            disabled={pending || !credentials.username || !credentials.password}
                            startIcon={(pending && selected === "update") ? <CircularProgress size={16} /> : <Sync />}>
                            Uppdatera
                        </Button>
                    </div>
                </div>
            </Paper>
            {/* end */}

            {/* start: 2026-12-23 17:50 */}
            {/* Add a user to an AD group */}
            <Paper variant="outlined" sx={paperSx}>
                <div className="d-row jc-between w-100">
                    <div>
                        <Typography variant="subtitle1">{membership.remove ? "Ta bort från grupp" : "Lägg till i grupp"}</Typography> {/* 2026-12-23 20:30 */}
                        <Typography variant="caption" color="text.secondary">Lägg till eller ta bort en användare i en grupp i AD</Typography> {/* 2026-12-23 20:30 */}
                    </div>
                    <div className="d-row" style={rowStyle}>
                        {/* start: 2026-12-23 20:30 - the checkbox switches add/remove */}
                        <FormControlLabel label="Ta bort" disabled={pending}
                            control={<Checkbox size="small" checked={membership.remove} onChange={(e) => setMembership({ ...membership, remove: e.target.checked })} />} />
                        {/* end */}
                        {/* start: 2026-12-23 18:20 - dropdown lists instead of text fields */}
                        <Autocomplete size="small" sx={fieldSx} disabled={pending}
                            options={options.groups}
                            value={membership.groupName || null}
                            onChange={(e, value) => setMembership({ ...membership, groupName: value ?? "" })}
                            renderInput={(params) => <TextField {...params} label="Gruppnamn" />} />
                        {/* start: 2026-12-23 21:15 - freeSolo: a username can be typed even if the user is not in the list */}
                        <Autocomplete size="small" sx={fieldSx} disabled={pending} freeSolo
                            options={options.users}
                            value={options.users.find(x => x.id === membership.member) ?? (membership.member || null)}
                            getOptionLabel={OptionLabel}
                            isOptionEqualToValue={(option, value) => option?.id === (value?.id ?? value)}
                            onChange={(e, value) => setMembership({ ...membership, member: MemberValue(value) })}
                            onInputChange={(e, input, reason) => reason === "input" && setMembership({ ...membership, member: input.trim() })}
                        /* end */
                            renderOption={(props, option) => {
                                const { key, ...rest } = props;
                                return <li key={`${option.id ?? key}`} {...rest}>
                                    <span className="d-row jc-between w-100">{option.primary} <span className="secondary-span">{option.secondary}</span></span>
                                </li>;
                            }}
                            renderInput={(params) => <TextField {...params} label="Användare" />} />
                        {/* end */}
                        <TextField size="small" sx={fieldSx} label="Användarnamn" autoComplete="off" disabled={pending}
                            value={membership.username} onChange={(e) => setMembership({ ...membership, username: e.target.value })} />
                        <TextField size="small" sx={fieldSx} label="Lösenord" type="password" autoComplete="new-password" disabled={pending}
                            value={membership.password} onChange={(e) => setMembership({ ...membership, password: e.target.value })} />
                        <Button variant="outlined" color="primary" sx={buttonSx} onClick={onAddToGroup}
                            disabled={pending || !membership.groupName || !membership.member || !membership.username || !membership.password}
                            startIcon={(pending && selected === "group") ? <CircularProgress size={16} /> : (membership.remove ? <Remove /> : <Add />)}> {/* 2026-12-23 20:30 */}
                            {membership.remove ? "Ta bort" : "Lägg till"} {/* 2026-12-23 20:30 */}
                        </Button>
                    </div>
                </div>
            </Paper>
            {/* end */}

            {/* start: 2026-12-23 20:30 */}
            {/* Change an AD attribute of an employee */}
            <Paper variant="outlined" sx={paperSx}>
                <div className="d-row jc-between w-100">
                    <div>
                        <Typography variant="subtitle1">Ändra attribut</Typography>
                        <Typography variant="caption" color="text.secondary">Ändra ett attribut för en användare i AD, tomt värde rensar det</Typography>
                    </div>
                    <div className="d-row" style={rowStyle}>
                        {/* start: 2026-12-23 21:15 - freeSolo: a username can be typed even if the user is not in the list */}
                        <Autocomplete size="small" sx={fieldSx} disabled={pending} freeSolo
                            options={options.users}
                            value={options.users.find(x => x.id === attribute.member) ?? (attribute.member || null)}
                            getOptionLabel={OptionLabel}
                            isOptionEqualToValue={(option, value) => option?.id === (value?.id ?? value)}
                            onChange={(e, value) => setAttribute({ ...attribute, member: MemberValue(value) })}
                            onInputChange={(e, input, reason) => reason === "input" && setAttribute({ ...attribute, member: input.trim() })}
                        /* end */
                            renderOption={UserOption}
                            renderInput={(params) => <TextField {...params} label="Användare" />} />
                        <TextField size="small" sx={fieldSx} label="Attribut" placeholder="t.ex. mail" autoComplete="off" disabled={pending}
                            value={attribute.attribute} onChange={(e) => setAttribute({ ...attribute, attribute: e.target.value })} />
                        <TextField size="small" sx={fieldSx} label="Värde" autoComplete="off" disabled={pending}
                            value={attribute.value} onChange={(e) => setAttribute({ ...attribute, value: e.target.value })} />
                        <TextField size="small" sx={fieldSx} label="Användarnamn" autoComplete="off" disabled={pending}
                            value={attribute.username} onChange={(e) => setAttribute({ ...attribute, username: e.target.value })} />
                        <TextField size="small" sx={fieldSx} label="Lösenord" type="password" autoComplete="new-password" disabled={pending}
                            value={attribute.password} onChange={(e) => setAttribute({ ...attribute, password: e.target.value })} />
                        <Button variant="outlined" color="primary" sx={buttonSx} onClick={onUpdateAttribute}
                            disabled={pending || !attribute.member || !attribute.attribute || !attribute.username || !attribute.password}
                            startIcon={(pending && selected === "attribute") ? <CircularProgress size={16} /> : <Save />}>
                            Spara
                        </Button>
                    </div>
                </div>
            </Paper>
            {/* end */}

            {/* start: 2026-12-23 22:00 */}
            {/* Unlock an employee if the account is locked */}
            <Paper variant="outlined" sx={paperSx}>
                <div className="d-row jc-between w-100">
                    <div>
                        <Typography variant="subtitle1">Lås upp</Typography>
                        <Typography variant="caption" color="text.secondary">Lås upp kontot i AD om det är låst</Typography>
                    </div>
                    <div className="d-row" style={rowStyle}>
                        <Autocomplete size="small" sx={fieldSx} disabled={pending} freeSolo
                            options={options.users}
                            value={options.users.find(x => x.id === unlock.member) ?? (unlock.member || null)}
                            getOptionLabel={OptionLabel}
                            isOptionEqualToValue={(option, value) => option?.id === (value?.id ?? value)}
                            onChange={(e, value) => setUnlock({ ...unlock, member: MemberValue(value) })}
                            onInputChange={(e, input, reason) => reason === "input" && setUnlock({ ...unlock, member: input.trim() })}
                            renderOption={UserOption}
                            renderInput={(params) => <TextField {...params} label="Användare" />} />
                        <TextField size="small" sx={fieldSx} label="Användarnamn" autoComplete="off" disabled={pending}
                            value={unlock.username} onChange={(e) => setUnlock({ ...unlock, username: e.target.value })} />
                        <TextField size="small" sx={fieldSx} label="Lösenord" type="password" autoComplete="new-password" disabled={pending}
                            value={unlock.password} onChange={(e) => setUnlock({ ...unlock, password: e.target.value })} />
                        <Button variant="outlined" color="primary" sx={buttonSx} onClick={onUnlock}
                            disabled={pending || !unlock.member || !unlock.username || !unlock.password}
                            startIcon={(pending && selected === "unlock") ? <CircularProgress size={16} /> : <LockOpen />}>
                            Lås upp
                        </Button>
                    </div>
                </div>
            </Paper>
            {/* end */}
        </>
    )
}

export default Settings;
// end