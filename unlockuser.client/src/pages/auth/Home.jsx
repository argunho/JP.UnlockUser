import { useEffect, use, useReducer, useState, useActionState } from 'react'; // 2026-12-17 17:33

// Installed
import { useOutletContext, useNavigate, useLocation, Link } from 'react-router-dom'; //, useSearchParams // 2026-12-28 12:30 - Link
import { Alert, Snackbar } from '@mui/material'; // 2026-12-28 12:30, 2026-12-28 12:45 - Snackbar

// Components
import ListLoading from './../../components/lists/ListLoading';
import ListsView from './../../components/lists/ListsView';
import ModalSuccess from '../../components/modals/ModalSuccess';
import ResultBlock from '../../components/blocks/ResultBlock';
import PendingCasesAlert from '../../components/blocks/PendingCasesAlert'; // 2026-12-23 21:30

// Functions
import { Claim } from '../../functions/DecodedToken';

// Storage
import { FetchContext } from '../../storage/FetchContext';
import SearchForm from '../../components/blocks/SearchForm';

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
                ...state, [action.name]: value, isChanged: false, isSelected: false, users: null // 2026-12-17 17:33
            };
        case "RESULT":
            return {
                ...state, [action.name]: value, isChanged: false, isSelected: false, isCleaned: new Date().getMilliseconds() // 2026-12-17 17:33
            };
        case "RESET":
            return {
                ...state, isChanged: false, isSelected: false, users: null, isMatch: false, byOffice: false, isCleaned: new Date().getMilliseconds() // 2026-12-17 17:33
            };
        default:
            return state;
    }
}

// Css
import './../../assets/css/home.css';

function Home() {

    const [state, dispatch] = useReducer(actionReducer, initialState);
    const { isClass, isSelected, isChanged, byOffice, users, group, search } = state; // 2026-12-17 17:33

    const permissionGroups = Claim("permissions")?.split(",");
    const username = Claim("username");
    const impersonating = Claim("impersonating") != null;
    // start: 2026-12-28 12:30 - a manager without own permissions: only the own employees, info with a link to Mina behörigheter
    const managerWithoutAccess = Claim("roles")?.includes("IsManager") && !(permissionGroups?.filter(x => x?.trim()).length > 0)
        && !Claim("openAccess") && !Claim("limitedAccess");
    const [showManagerInfo, setShowManagerInfo] = useState(true); // 2026-12-28 12:45 - closed only for this visit
    // end

    const { schools, group: groupName } = useOutletContext();
    const { response, success, pending: loading, fetchData, handleResponse } = use(FetchContext); // 2026-12-17 17:33
    const gn = group ? group?.toLowerCase() : groupName;

    const navigate = useNavigate();
    const loc = useLocation();
    const key = loc.state?.key;
    const [accounts, setAccounts] = useState(null); // 2026-12-17 17:33 - state instead of a ref, the form must be rendered again when the data is loaded

    // Get collection by group name
    async function get() {
        if (!gn) return; // 2026-10-02
        try {

            const collection = await fetchData({ // 2026-12-17 17:33
                api: `data/groups/by/${gn}/${username}/${impersonating}`, 
                action: "return" 
            });
            setAccounts(collection ?? null); // 2026-12-17 17:33

            if (collection?.length == 0) { // 2026-12-17 17:33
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
        const res = accounts?.filter( // 2026-12-17 17:33
            x => x?.office?.toLowerCase().includes(key.toLowerCase()));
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

    function onReset() {
        if (response)
            handleResponse();

        dispatch({ type: "RESET" });
    }

    // start: 2026-12-17 17:33
    // Moved back from SearchForm.jsx, the result list is shown here
    function onChange(e) {
        if (!accounts)
            return;

        const lgh = e.target.value?.length;
        const min = (isClass ? 0 : 1);
        if (isClass && !isSelected)
            return;
        else if ((isChanged && lgh > min) || (!isChanged && lgh === min))
            return;

        handleDispatch("isChanged", !isChanged);
    }

    // Function - submit form
    async function onSubmit(previous, fd) {

        const key = fd.get("key")?.toLowerCase();
        const match = fd.get("match") === "on" ? true : false;
        const school = fd.get("school") ?? null;

        if (!key || key?.length == 0)
            return;
        else if (isClass && (!school || school?.length == 0))
            return;

        const data = { key: key, match, school };

        handleDispatch("search", key, "PARAM");

        await new Promise(resolve => setTimeout(resolve, 1000));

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
            if (key === "*.*")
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
                    res = accounts?.filter(x => x?.office?.toLowerCase().startsWith(key));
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

        res = Array.isArray(res) ? [...res].sort((a, b) => a.displayName?.toLowerCase().localeCompare(b.displayName?.toLowerCase())) : []; // 2026-12-17 17:33 - a copy, sort must not change the accounts state
        handleDispatch("users", res, "RESULT"); // 2026-09-03
        return Array.isArray(res) ? null : data;
    }

    const [formState, formAction, pending] = useActionState(onSubmit, null);
    // end

    return (
        <>

            {/* Search form */}
            {/* start: 2026-12-17 17:33 */}
            <SearchForm
                state={state}
                formState={formState}
                formAction={formAction}
                loading={loading}
                pending={pending}
                ready={!!accounts}
                schools={schools}
                permissions={permissionGroups}
                gn={gn}
                onDispatch={handleDispatch}
                onChange={onChange}
                onReset={onReset} />
            {/* end */}

            {/* Result info box */}
            <ResultBlock 
                users={users} 
                pending={pending} 
                isClass={isClass} 
                res={accounts} 
                group={gn} 
                search={search}
                onReset={onReset} />


            {/* List loading */}
            {(!users || pending) && <ListLoading rows={5} pending={pending} />}

            {/* Results of search */}
            {(users?.length > 0 && !pending) && <ListsView
                list={users}
                grouped="office"
                group={gn}
                multiple={isClass}
            />}

            {/* start: 2026-12-28 12:30 - info for a manager without own permissions // 2026-12-28 12:45 - a snackbar, larger text // 2026-12-28 12:50 - on the right, the link in blue */}
            <Snackbar open={managerWithoutAccess && showManagerInfo} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
                {/* 2026-12-28 12:55 - the blue (filled) background again, the link as a white label with blue text so it stands out */}
                <Alert severity="info" variant="filled" onClose={() => setShowManagerInfo(false)}
                    sx={{ maxWidth: "560px", fontSize: "18px", boxShadow: 3, "& .MuiAlert-message": { fontSize: "18px" }, // 2026-12-28 13:00 - larger text
                        "& a": { color: "info.dark", backgroundColor: "#FFFFFF", padding: "1px 8px", borderRadius: "4px", textDecoration: "none", whiteSpace: "nowrap" } }}>
                    Hej {Claim("displayName")}! Här kan du söka efter dina medarbetare och ansöka om behörighet åt dem.
                    Du har själv ingen behörighet i Unlock User. Vill du ansöka om behörighet för dig själv,
                    gå till <Link to="/view/my/permissions"><b>Mina behörigheter</b></Link>.
                </Alert>
            </Snackbar>
            {/* end */}

            {/* Success modal */}
            {success && <ModalSuccess onClose={() => handleResponse()} />}

            {/* Topdesk cases and access requests to handle, bottom left */}
            <PendingCasesAlert /> {/* 2026-12-23 21:30 */}
        </>
    )
}

export default Home;