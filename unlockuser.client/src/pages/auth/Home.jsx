import { useEffect, use, useReducer, useRef, useActionState, useState } from 'react';

// Installed
import { SearchOffSharp, SearchSharp, Close, List } from '@mui/icons-material';
import {
    Button, FormControl, FormControlLabel, Tooltip, IconButton,
    Radio, RadioGroup, TextField, Checkbox, InputAdornment, LinearProgress
} from '@mui/material';
import { useOutletContext, NavLink, useNavigate, useLocation } from 'react-router-dom'; //, useSearchParams

// Components
import ModalView from '../../components/modals/ModalView';
import DropdownMenu from '../../components/lists/DropdownMenu';
import AutocompleteList from './../../components/lists/AutocompleteList';
import ListLoading from './../../components/lists/ListLoading';
import ListsView from './../../components/lists/ListsView';
import Message from '../../components/blocks/Message';
import ActionsTab from './../../components/blocks/ActionsTab';
import ModalCaseForm from '../../components/modals/ModalCaseForm';
import ModalSuccess from '../../components/modals/ModalSuccess';

// Functions
import { Claim } from '../../functions/DecodedToken';

// Storage
import { FetchContext } from '../../storage/FetchContext';

// Models
import { AllTips, Tips } from '../../models/HelpTexts';

const radioChoices = [
    { label: "Användare", value: "user" },
    { label: "Klass elever", value: "students" }
]

const initialState = {
    group: "",
    users: null,
    search: null,
    byOffice: false,
    isClass: false,
    isSelected: false,
    isMatch: false,
    isChanged: false,
    isCleaned: null
}

// Action reducer
function actionReducer(state, action) {
    const value = action.payload ? action.payload : null;
    switch (action.type) {
        case "PARAM":
            return {
                ...state, [action.name]: value
            };
        case "START":
            return {
                ...state, [action.name]: value, isClass: false
            };
        case "SEARCH_OPTION":
            return {
                ...state, [action.name]: value, isChanged: false, users: null
            };
        case "RESULT":
            return {
                ...state, [action.name]: value, isChanged: false, isCleaned: new Date().getMilliseconds()
            };
        case "RESET":
            return {
                ...state, isChanged: false, users: null, isMatch: false, byOffice: false, isCleaned: new Date().getMilliseconds()
            };
        default:
            return state;
    }
}

// Css
import './../../assets/css/home.css';
import Renew from '../../components/blocks/Renew';

function Home() {

    const [state, dispatch] = useReducer(actionReducer, initialState);
    const { isClass, isMatch, isSelected, isChanged, isCleaned, byOffice, users, group, search } = state;

    const permissionGroups = Claim("permissions")?.split(",");
    const username = Claim("username");
    const impersonating = Claim("impersonating") != null;

    const { schools, group: groupName } = useOutletContext();
    const { response, success, pending: loading, fetchData, handleResponse } = use(FetchContext);
    const gn = group ? group?.toLowerCase() : groupName;

    const navigate = useNavigate();
    const loc = useLocation();
    const key = loc.state?.key;
    const refSubmit = useRef(null);
    const refAutocomplete = useRef(null);
    const groupAccountsRef = useRef(null);

    const [caseModal, setCaseModal] = useState(false);

    function waitForCollection(timeout = 60000) {
        return new Promise((resolve) => {
            if (groupAccountsRef.current !== null)
                return resolve(groupAccountsRef.current);

            const start = Date.now();
            const interval = setInterval(() => {
                if (groupAccountsRef.current !== null || Date.now() - start >= timeout) {
                    clearInterval(interval);
                    resolve(groupAccountsRef.current);
                }
            }, 100);
        });
    }

    // Get collection by group name
    async function get() {
        if (!gn) return; // 2026-10-02
        try {

            groupAccountsRef.current = await fetchData({ 
                api: `data/groups/by/${gn}/${username}/${impersonating}`, 
                action: "return" 
            });

            if (groupAccountsRef.current?.length == 0) {
                const logged = sessionStorage.getItem("logged");
                if (logged) {
                    const loginTime = new Date(logged).getTime();
                    const now = Date.now();
                    const minutesPassed = (now - loginTime) / (1000 * 60);

                    if (minutesPassed >= 60)
                        navigate("/session/expired");
                }
            }
        } catch (error) {
            console.error(error);
        }
    }

    useEffect(() => {
        document.title = "UnlockUser | Sök";
    }, []);

    useEffect(() => {
        if (!key) return;

        onReset();
        const collection = groupAccountsRef.current;
        const res = collection?.filter(x => x?.office?.toLowerCase().includes(key.toLowerCase()));
        handleDispatch("byOffice", true);
        handleDispatch("users", Array.isArray(res) ? res : [], "RESULT");
    }, [key])


    useEffect(() => {
        get();
        
        if(loc.state?.users){
            handleDispatch("users", loc.state?.users, "RESULT"); 
        }
    }, [gn])

    useEffect(() => {
        if (!permissionGroups)
            return;

        const currentGroup = groupName ? permissionGroups?.find(x => x?.toLowerCase() == groupName) : permissionGroups[0];
        handleDispatch("group", currentGroup, "START");
        onReset();
    }, [groupName])

    function handleDispatch(name, value, type = "PARAM") {
        dispatch({ type: type, name: name, payload: value });
    }

    function onChange(e) {
        if (!groupAccountsRef?.current)
            return;

        const lgh = e.target.value?.length;
        const min = (isClass ? 0 : 1);
        if(isClass && !refAutocomplete?.current)
            return;
        else if((isChanged && lgh > min) || (!isChanged && lgh === min))
            return;

        handleDispatch("isChanged", !isChanged);
    }

    // Function - submit form
    async function onSubmit(previous, fd) {

        const key = fd.get("key")?.toLowerCase();
        const match = fd.get("match") === "on" ? true : false;
        const school = fd.get("school") ?? null;

        if(!key || key?.length == 0)
            return;
        else if(isClass && (!school || school?.length == 0))
            return;

        const data = { key: key, match, school };

        handleDispatch("search", key, "PARAM");

        if (groupAccountsRef.current === null)
            await waitForCollection(120000);
        else
            await new Promise(resolve => setTimeout(resolve, 1000));

        const accounts = groupAccountsRef.current;

        // start: 2026-09-22
        // Shared predicate for the two near-identical filters below.
        // checkUsernameOnMatch keeps the small behavior difference between the two original branches.
        const matchesKey = (x, { checkUsernameOnMatch = false } = {}) => {
            const displayName = x?.displayName?.toLowerCase();
            const username = x?.username?.toLowerCase();

            if (match)
                return checkUsernameOnMatch ? (displayName === key || username === key) : displayName === key;

            const email = x?.email?.toLowerCase();
            return displayName?.includes(key) || email?.startsWith(key.replace(" ", ".")) || username?.startsWith(key);
        };
        // end

        let res = null;
        if (accounts?.length > 0) {
            if(key === "*.*")
                res = accounts;
            // start: 2026-11-23 21:30
            // "*.*10" = the first 10 accounts, "*.*an" = accounts whose name starts with "an" (key is already lower case)
            else if (key.startsWith("*.*")) {
                const rest = key.substring(3).trim();
                if (/^\d+$/.test(rest))
                    res = accounts.slice(0, Number(rest));
                else
                    res = accounts.filter(x => x?.displayName?.toLowerCase().startsWith(rest));
            }
            // end
            else if (gn === "overview") {
                if (byOffice)
                    res = accounts?.filter(x => x?.office?.toLowerCase().includes(key));
                else
                    res = accounts?.filter(x => matchesKey(x, { checkUsernameOnMatch: true })); // 2026-09-22
            } else {
                res = (isClass)
                    ? accounts?.filter(x => x?.department?.toLowerCase() === key && x?.office?.startsWith(school))
                    : accounts?.filter(x => matchesKey(x)); // 2026-09-22

                // start: 2026-08-27 09:57
                if (isClass && res?.length > 0 && res.find(x => !x.lastLoginTime) !== null) {
                    const now = new Date();

                    // School year starts in August: Aug-Dec use this year, Jan-Jul use previous year
                    const schoolYearStartYear = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
                    const schoolYearStart = new Date(schoolYearStartYear, 7, 1);

                    res = res.map(item => {
                        let lastTime = item?.lastLoginTime;
                        if (!lastTime)
                            return item;

                        let date = lastTime != null ? new Date(lastTime) : null;
                        if (date === null || date > schoolYearStart) {
                            return item;
                        }
                    }).filter(Boolean);
                }
                // end
            }
        }

        res = Array.isArray(res) ? res?.sort((a, b) => a.displayName?.toLowerCase().localeCompare(b.displayName?.toLowerCase())) : [];
        handleDispatch("users", res, "RESULT"); // 2026-09-03
        return Array.isArray(res) ? null : data;
    }

    function onReset() {
        if (response)
            handleResponse();

        dispatch({ type: "RESET" });
    }

    const noResultView = <Message res={{
        color: "warning", msg: `Inga resultat hittades för <span style="color: inherit; background-color: #98f37c; padding: 3px 8px; font-weight: bold;">${search}</span>\n` +
            "\n• Sökparametrarna kan vara felstavade." +
            "\n• Personen, skolan eller klassen finns inte i databasen.." +
            "\n• Du saknar behörighet att hantera personens/classens konto." +
            "\n• Du försöker ändra lösenordet för ett administratörskonto. Av säkerhetsskäl får administratörer inte ändra lösenord för andra administratörer." +
            "\n\n Försök att justera din sökning eller kontrollera stavningen." +
            "\n\n\n <span style='color: #cc0000;font-style: normal;font-weight:bold'>Observera!</span> Om du tidigare under den pågående sessionen kunde hitta personen men inte längre kan göra det, kan det bero på att tiden för personsökningen har löpt ut." +
            "\n<a href='/session/logout' style='color: var(--color-active)'>Logga ut</a> och logga in igen för att fortsätta använda webbplatsen."
    }} cancel={onReset} >
            <ActionsTab action={{
                name: "Registrtera ärende i Topdesk",
                color: "warning",
                confirm: false
            }} onClick={() => setCaseModal(true)}>

                {/* Renew session data/access permissions */}
                <Renew styles={{ marginLeft: "20px", backgroundColor: "transparent" }} color="primary" size="large" />
            
            </ActionsTab>
    </Message>
    
    // start: 2026-08-27 10:13
    const schoolYearStartLabel = (() => {
        const now = new Date();
        const year = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
        return new Date(year, 7, 1).toLocaleDateString("sv-SE", { month: "long", year: "numeric" });
    })();
    // end

    const [formState, formAction, pending] = useActionState(onSubmit, { errors: null });

    return (
        <>
            {/* Search form */}
            <form key={isCleaned} className='d-row search-form w-100' action={formAction}>

                {/* Collections list to choose */}
                {isClass && <AutocompleteList
                    label="Skolnamn"
                    name="school"
                    collection={schools}
                    required={true}
                    shrink={true}
                    disabled={loading || pending}
                    defValue={formState ? formState?.school : ""}
                    keyword="id"
                    onClick={(val) => handleDispatch("isSelected", !!val)}
                    ref={refAutocomplete}
                />}

                {/* Field name */}
                <TextField
                    name="key"
                    label={isClass ? "Klassbeteckning" : "Namn"}
                    required
                    fullWidth
                    autoComplete="off"
                    autoSave="off"
                    defaultValue={formState?.name ?? ""}
                    onChange={onChange}
                    className={`${(gn !== "overview" && permissionGroups?.length > 1) ? "search-wrapper " : ""}w-100`}
                    InputProps={{
                        maxLength: 30,
                        minLength: 2,
                        endAdornment: <InputAdornment position="end">
                            {/* Checkbox and search by office */}
                            {gn === "overview" && <FormControlLabel
                                control={<Checkbox
                                    name="match"
                                    disabled={pending}
                                    checked={byOffice}
                                    onClick={() => {
                                        handleDispatch("byOffice", !byOffice)
                                        handleDispatch("isMatch", false)
                                    }} />}
                                label="Avdelning/Skola" />}

                            {/* Checkbox and radio with search parameters to choose for user search */}
                            {!isClass && <FormControlLabel
                                control={<Checkbox
                                    name="match"
                                    disabled={isClass || pending}
                                    checked={isMatch}
                                    onClick={() => {
                                        handleDispatch("isMatch", !isMatch)
                                        handleDispatch("byOffice", false)
                                    }} />}
                                label="Exakt matchning" />}

                            {/* Reset form - button */}
                            <Button
                                color="error"
                                className="search-reset"
                                type="reset"
                                disabled={loading || !isChanged || pending}
                                onClick={() => dispatch({ type: "RESET" })}
                                edge="end">
                                <SearchOffSharp />
                            </Button>

                            {/* Submit form - button */}
                            <Button variant={isChanged ? "contained" : "outlined"}
                                color={isChanged ? "primary" : "inherit"}
                                className="search-button"
                                type="submit"
                                disabled={!isChanged || loading || pending}
                                ref={refSubmit}
                                edge="end">
                                <SearchSharp />
                            </Button>
                        </InputAdornment>
                    }}
                    InputLabelProps={{ shrink: true }}
                    disabled={loading || pending || (isClass && !isSelected)}
                    placeholder={!groupAccountsRef?.current ? "Data hämtas, var vänlig och vänta ..." : (isClass
                        ? "Skriv exakt klassbeteckning här ..."
                        : (isMatch ? "Skriv exakt fullständigt namn eller anvädarnamn här ..." : "Sök ord här ..."))
                    }
                    onKeyDown={(e) => {
                        if (e.key === "Enter")
                            refSubmit.current?.click();
                    }}
                />

                {/* Choose group */}
                {(permissionGroups?.length > 1 && gn !== "overview") && <DropdownMenu
                    label="Hanteras"
                    list={permissionGroups}
                    value={group ? group : ""}
                    link="/search/"
                    disabled={permissionGroups?.length === 1 || !groupAccountsRef?.current} />}
            </form>

            {/* Radio buttons to choice one of search alternatives */}
            {gn === "studenter" && <FormControl className="actions-wrapper d-row ai-end w-100">
                <RadioGroup
                    row
                    name="row-radio-buttons-group">

                    {/* Loop of radio input choices */}
                    {radioChoices?.map((p, index) => (
                        <FormControlLabel
                            key={index}
                            control={<Radio
                                checked={p.value === "user" ? !isClass : isClass}
                                color="success" />}
                            label={p.label}
                            onChange={() => handleDispatch("isClass", !isClass, "SEARCH_OPTION")} />
                    ))}
                </RadioGroup>
            </FormControl>}

            {/* Result info box */}
            <div className='d-row jc-between w-100 result-box'>
                {/* Result info */}
                <div className="vlr-info d-column ai-start">
                    <span>{pending ? "Sökning pågår..." : "Resultat"}</span>
                    <span className="d-row jc-start" style={{ color: users ? "var(--color-active)" : "var(--color-gray)" }}>
                        {users?.length > 0 && <List size="small" color="primary" style={{ marginRight: 10 }} />}
                        {(users && !pending) ? `${users?.length} användare` : "*****************"}
                    </span>
                </div>

                {/* Actions */}
                <div className="d-row">
                    {/* Button to reset search result */}
                    {users?.length > 0 && <Tooltip
                        title="Rensa sökresultaten."
                        classes={{ tooltip: "tooltip tooltip-red", arrow: "tooltip-arrow-red" }}
                        arrow>
                        <IconButton variant="text"
                            color="error"
                            className="reset-button"
                            onClick={onReset} >
                            <Close />
                        </IconButton>
                    </Tooltip>}

                    {/* Check permissions */}
                    {users?.length == 0 && <Button component={NavLink} color="secondary" to="/view/my/permissions">
                        Kontrollera mina behörigheter
                    </Button>}

                    {/* Modal  window with help texts */}
                    <ModalView
                        label="Förklaring av sökparametrar"
                        content={gn === "studenter" ? AllTips : Tips} />
                </div>

                {/* Loading */}
                {!groupAccountsRef?.current && <LinearProgress color="primary" className="box-loading" />}
            </div>

            {/* Info message */}
            {/* start: 2026-08-27 10:13 */}
            {(isClass && users?.length > 0 && !pending) && <Message
                res={{
                    color: "info",
                    msg: (users.find(x => !x.lastLoginTime) !== null ? `Listan visar endast elever som har loggat in sedan ${schoolYearStartLabel} (innevarande läsår). Elever som inte loggat in sedan dess visas inte här.\n` : null) +
                        "Saknas en elev i listan? Sök då efter eleven separat med användarnamn under alternativet \"Användare\"." // 2026-08-27 10:16
                }} />}
            {/* end */}

            {/* List loading */}
            {(!users || pending) && <ListLoading rows={5} pending={pending} />}

            {/* No result - message */}
            {(users?.length === 0 && !pending) && noResultView}

            {/* Results of search */}
            {(users?.length > 0 && !pending) && <ListsView
                list={users}
                grouped="office"
                group={gn}
                multiple={isClass}
            />}

            {/* Form modal */}
            {caseModal && <ModalCaseForm label="Ärende formulär" onClose={() => setCaseModal(false)} required={true} />}

            {/* Success modal */}
            {success && <ModalSuccess onClose={() => handleResponse()} />}
        </>
    )
}

export default Home;


// Navigate to search query page
// let navLink = `/search/${gn}?name=${name.replaceAll(" ", "%20")}`;
// if(match)
//     navLink += "&match=on";
// if(school)
//     navLink += `&school=${school}`;

// navigate(navLink, { replace: true });
        
// const [ searchParams ] = useSearchParams();
// const name = searchParams.get('name') ?? null;

// const messagePromise = shouldFetchMessage
//     ? ApiRequest("article/popup/message")
//     : Promise.resolve(null);

// const [message, collection] = await Promise.all([
//     messagePromise,
//     ApiRequest(`data/groups/by/${gn}`),
// ]);