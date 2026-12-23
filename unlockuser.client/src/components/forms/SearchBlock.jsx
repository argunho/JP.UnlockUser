import { useState, useEffect, use } from 'react'; // 2026-11-20 13:10, 2026-12-18 11:10

// Installed
import {
    IconButton, TextField, InputAdornment, Paper, Typography
} from '@mui/material';
import { SearchSharp, SearchOffSharp, VerifiedUser } from '@mui/icons-material';

// Components
import Message from '../../components/blocks/Message';
import ListView from './../../components/lists/ListView';
import DecisionForm from '../../components/forms/DecisionForm'; // 2026-12-23 16:40 - was RequestForm (the logged in user's own request)

// Storage
import { FetchContext } from '../../storage/FetchContext'; // 2026-12-18 11:10

// Models
import { Messages } from '../../models/HelpTexts';

// Functions
import { Capitalize, CheckEmail, CheckUsername } from './../../functions/Helpers';

function replace(str, group) {
    return str?.replace(/\{group\}/g, `<span style="color: red">${group ?? ""}</span>`); // 2026-12-18 11:10 - a default value does not replace null
}

function SearchBlock({
    list, user, visible, isManager,
    access, loginCheck }) {

    // start: 2026-12-18 11:10
    const { response, fetchData, handleResponse } = use(FetchContext);
    const name = user?.displayName ?? user?.username ?? ""; // username if the name is missing in AD
    // end

    // start: 2026-12-18 11:07
    const msgs = Object.fromEntries(Object.entries(Messages).map(([key, item]) => [key, {
        ...item,
        msg: item.msg?.replace(/\{name\}/g, `<span style="color: red">${name}</span>`) // 2026-12-18 11:10
    }]));
    // end

    let { managers, employees, politicians, offices, groups, schools } = user?.permissions ?? {};
    offices = (offices ?? []).map(o => o.toLowerCase()); // 2026-12-23 16:00
    groups = (groups ?? []).map(g => g.toLowerCase()); // 2026-12-23 16:00
    schools = (schools ?? []).map(s => s.toLowerCase()); // 2026-12-23 16:00

    const hasPermission = groups?.length > 0;
    const showRequest = isManager && !hasPermission; // RequestForm shows the server response itself // 2026-12-23 16:00 - moved below hasPermission

    const initialMessage = hasPermission ? msgs.info : msgs.noPermission; // 2026-11-20 13:22
    const [message, setMessage] = useState(initialMessage); // 2026-11-20 13:22
    const [matched, setMatched] = useState([]);
    const [value, setSearchValue] = useState("");
    const [checkedUser, setCheckedUser] = useState(null);

    // start: 2026-11-20 13:22
    // The same component is reused when another user is opened, reset the local state
    useEffect(() => {
        setMessage(initialMessage);
        setCheckedUser(null);
        setMatched([]);
        setSearchValue("");
    }, [user?.username, hasPermission])
    // end

    function handleChecked(userToCheck) {
        setMatched([]);
        const userManager = userToCheck?.manager ? userToCheck.manager?.trim()?.substring(3, userToCheck.manager.indexOf(',')) : null;
        let { username, group, office, isModerator } = userToCheck ?? {};

        group = group.toLowerCase();
        office = office.toLowerCase();
        setCheckedUser(userToCheck);
        let obj = "";

        if (!userToCheck)
            obj = msgs.none;
        else if ((group === "studenter" && !schools?.includes(office))
            || (group === "personal" && !managers?.includes(userManager) && !employees?.includes(username)
                && !offices?.includes(office))
            || (group === "politiker" && !politicians?.includes(username))) {
            obj = msgs.warning;
        }
        else if (user?.username === username)
            obj = msgs.same;
        else if (isModerator && !employees?.includes(username))
            obj = msgs.forbid;
        else if (!groups?.includes(group))
            obj = msgs.error;
        else
            obj = msgs.success;

        obj = { ...obj, msg: replace(obj.msg, group) }; // 2026-12-18 11:07 - checked is not updated yet here

        setMessage(obj);
    }

    async function onSubmit() {

        onReset();

        // const value = ref.current.value;
        if (!value || value.length == 0)
            return;
        else if (!list && !parseInt(value.slice(0, 6)))
            return;
        const equals = CheckUsername(value) || CheckEmail(value);

        var res = list?.length > 0
            ? (equals ? list.find(x => x.username === value || x.email === value)
                : list.filter(x => x?.displayName.toLowerCase().includes(value.toLowerCase())))
            : await fetchData({ api: `user/by/${value}/search/${true}`, method: "get", action: "return" });

        // start: 2026-12-18 11:10
        // A user that is not in the cache comes from the server as { user, collections }, not as the user itself
        if (res?.user)
            res = res.user;
        // end

        if (Array.isArray(res) && res?.length > 1) {
            setMatched(res);
            return;
        } else if (Array.isArray(res))
            handleChecked(res[0]);
        else
            handleChecked(res);
    }

    function onReset() {
        setMessage(initialMessage); // 2026-11-20 13:22
        setCheckedUser(null);
        setSearchValue("");
        setMatched([]);
        if (response) handleResponse();
    }

    return (
        <>
            {(!isManager || matched?.length > 0) && <Paper
                elevation={3}
                className="d-column jc-center ai-start w-100"
                sx={{ p: 3 }}>

                {(visible && hasPermission) && <TextField
                    fullWidth
                    key={message.msg}
                    className="w-100"
                    sx={{ mb: 4 }}
                    placeholder={list?.length > 0 ? "Sök med namn/anvädarnamn/email ..." : "Sök med användarnamn"}
                    value={value}
                    onChange={(e) => setSearchValue(e.target?.value)}
                    InputProps={{
                        endAdornment: <InputAdornment position="end">
                            {/* Reset form - button */}
                            <IconButton
                                color="error"
                                type="reset"
                                className="search-reset"
                                disabled={!value || value?.length == 0}
                                onClick={onReset}
                            >
                                <SearchOffSharp />
                            </IconButton>

                            {/* Submit form - button */}
                            <IconButton
                                onClick={onSubmit}
                                sx={{ marginRight: "5px" }} >
                                <SearchSharp />
                            </IconButton>
                        </InputAdornment>
                    }}
                    disabled={!hasPermission || access?.none}
                    onKeyDown={(e) => {
                        if (e.key === "Enter")
                            onSubmit();
                    }}
                />}

                {/* Local response. Checked user info */}
                {checkedUser
                    && <Paper
                        variant="outlined"
                        elevation={0}
                        className="w-100">

                        <Typography variant="h6" className="w-00 d-row jc-between" sx={{ p: 1, mb: 4, textTransform: "uppercase" }}>
                            {checkedUser.displayName} {checkedUser.isModerator && <VerifiedUser color="success" />}
                        </Typography>

                        <Paper
                            elevation={0}
                            sx={{ ml: 3, mr: 3, mb: 2, mt: 3 }}
                            className="d-row jc-between w-100">
                            <div>
                                <h4>Gruppnamn</h4>
                                <span> - {Capitalize(checkedUser?.group)}</span>
                            </div>
                            <div>
                                <h4>Arbetsplats</h4> {/* 2026-11-20 13:22 */}
                                <span> - {checkedUser?.office}</span>
                            </div>
                        </Paper>

                        {/* Inner message */}
                        <Message res={message} cancel={onReset} styles={{ marginTop: "40px", marginBottom: "0" }} />
                    </Paper>}

                {/* Message */}
                {(!checkedUser && matched?.length === 0)
                    && <div dangerouslySetInnerHTML={{ __html: message?.msg }} />}

                {/* Matched list */}
                {(matched?.length > 0 && !checkedUser) && <ListView
                    list={matched}
                    initials={true} styles={{ maxHeight: "calc(100vh - 450px)", overflow: "auto" }}
                    onClick={handleChecked} />}

                {/* Response from server */}
                {(!loginCheck && !showRequest && response && matched?.length == 0)
                    && <Message res={response} cancel={onReset} styles={{ marginBottom: "0" }} />} {/* 2026-12-18 11:10 */}
            </Paper>}

            {showRequest && <Paper
                elevation={3} // 2026-12-23 19:15 - the same look as the search block above (was variant="outlined")
                className="d-column jc-center ai-start w-100" // 2026-12-23 19:15 - w-100
                sx={{ mt: matched?.length > 0 ? 1 : 0, p: 3, minHeight: "300px" }}> {/* 2026-12-23 19:15 - p: 3 as the search block, 2026-12-23 19:20 - minHeight */}
                <DecisionForm username={user?.username} /> {/* 2026-12-23 16:40 - the manager applies for the opened employee */}
            </Paper>}
        </>
    )
}

export default SearchBlock;