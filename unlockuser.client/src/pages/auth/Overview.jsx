import { useEffect, useRef, useState, use, Fragment } from 'react'; // 2026-11-20 13:10

// Installed
import { useNavigate, useLoaderData } from 'react-router-dom';
import {
    IconButton, TextField, InputAdornment, List, ListItem, ListItemIcon,
    ListItemText, Avatar, Collapse, CircularProgress
} from '@mui/material';
import {
    Edit, Label, AlternateEmail, Password, Send, Check, Error,
    Business, AccountBalance, Shield, ArrowForward, FactCheck, KeyboardArrowDown, KeyboardArrowUp, Login
} from '@mui/icons-material';

// Components
import TabPanel from '../../components/blocks/TabPanel';
import Message from '../../components/blocks/Message';
import ModalForm from '../../components/modals/ModalForm';
import SearchBlock from './../../components/forms/SearchBlock';

// Functions
import { DecodedClaims } from './../../functions/DecodedToken';
import { Initials } from './../../functions/Helpers';

// Storage
import { FetchContext } from '../../storage/FetchContext';

function Overview() {
    const { user, moderators, collections } = useLoaderData();
    const { permissions, openAccess, limitedAccess, roles } = DecodedClaims();
    const { fetchData, response, pending, success, handleResponse } = use(FetchContext);
    const { groups } = user?.permissions ?? {};

    const accessToPasswordManage = permissions.split(',').find(x => x === user?.group) != null;
    const hasPermission = groups?.length > 0;
    const isEmployee = user?.passwordLength > 8;
    const isManager = roles.includes("IsManager");
    const visible = openAccess || limitedAccess;
    const access = {
        open: openAccess,
        limited: limitedAccess,
        none: !openAccess && !limitedAccess
    }

    const initials = Initials(user?.displayName ?? user?.username ?? "");

    const navigate = useNavigate();
    const [collapsed, setCollapsed] = useState(false);
    const [loginCheck, setLoginCheck] = useState(false);
    const passwordRef = useRef(null); // 2026-11-09 13:33

    // start: 2026-08-28 15:26
    useEffect(() => {
        if (!visible && !isManager)
            navigate("/search", { replace: true });
    }, [visible])

    useEffect(() => {
        if (success || (loginCheck && response)) {
            setTimeout(() => {
                handleResponse(null);
            }, 2000);
        }
    }, [success, response, loginCheck])
    // end


    function handleLoginCheck() {
        setLoginCheck(login => !login);
        if (success || pending || response)
            handleResponse(null);
    }

    async function checkLogin() {
        const password = passwordRef.current?.value;// start: 2026-11-09 13:33
        if (!password || password.length == 0)
            return;
        // end
        const data = { username: user?.username, password: password };
        await fetchData({ api: "authentication/check/login", method: "post", data: data }) ?? {};
    }

    const profileFields = [
        { label: "Användarnamn", value: user?.username, icon: Label },
        { label: "Email", value: user?.email, icon: AlternateEmail },
        { label: isEmployee ? "Arbetsplats" : "Plats", value: [user?.office, user?.office !== user?.department ? user?.department : null].filter(Boolean).join(" "), icon: Business },
        ...(isEmployee ? [{ label: "Förvaltning", value: user?.division, icon: AccountBalance }] : []),
        ...((hasPermission && visible) ? [{
            label: "Behörigheter", value: "", icon: Shield,
            props: {
                secondaryAction: <IconButton onClick={() => navigate(`/moderators/view/${user?.username}`)} sx={{ marginRight: "20px" }} >
                    <ArrowForward />
                </IconButton>
            }
        },] : []),
        ...(moderators?.length > 0 ? [{
            label: `Anställda med behörighet att ändra lösenord för ${user?.displayName ?? user?.username}`,
            value: `Behöriga anställda (${moderators.length})`,
            icon: FactCheck,
            collapse: true,
            props: {
                secondaryAction: <IconButton onClick={() => setCollapsed((open) => !open)} sx={{ marginRight: "20px" }}>
                    {collapsed ? <KeyboardArrowUp /> : <KeyboardArrowDown />}
                </IconButton>
            }
        }] : []),
        ...(visible ? [{
            label: "", value: "Kontrollera inloggning", icon: Login, props: {
                secondaryAction: <IconButton onClick={() => setLoginCheck(login => !login)} sx={{ marginRight: "20px" }}>
                    <Password />
                </IconButton>
            }
        }] : [])
    ];

    // If user not found
    if (!user) {
        return <Message res={response ?? {
            color: "warning",
            msg: "Den valda personen hittades inte."
        }} cancel={() => navigate(-1)} />;
    }

    return <>
        {/* Tab menu */}
        <TabPanel primary="Anvädarprofil" secondary={
            `<span class="secondary-span view">${isEmployee ? "Anställd" : "Student"}</span>`
        }>
            {/* If account is blocked */}
            <div className="d-row">
                {user?.isLocked && <span className="unlock-span locked-account">Kontot är låst</span>}

                {/* If the current user has permission to set or reset the password for the viewed user.. */}
                {accessToPasswordManage?.length > 0 && <IconButton
                    sx={{ marginRight: "20px" }}
                    onClick={() => navigate(`/manage/${user?.group?.toLowerCase()}/user/${user?.username}`)}>
                    <Edit />
                </IconButton>}
            </div>
        </TabPanel>

        <div className="d-row ai-stretch w-100 view-wrapper">

            {/* User profile info */}
            <section className="d-column jc-start ai-start w-100 box-primary">
                <div className="box-card-header d-row jc-start ai-center w-100">
                    <Avatar className="box-avatar">{initials}</Avatar>
                    <div className="d-column ai-start">
                        <h2>{user?.displayName ?? user?.username}</h2>
                        <span className="box-subtitle">{user?.title ? user?.title : (isEmployee ? "Anställd" : "Student")}</span>
                    </div>
                </div>

                <List className="box-list" disablePadding>
                    {profileFields.map(({ label, value, icon: Icon, collapse, props }) => <Fragment key={label}> {/* 2026-11-20 13:10 - the key must be on the outer element */}
                        <ListItem
                            // divider={index < profileFields.length - 1}, index
                            disableGutters
                            {...props}
                        >
                            <ListItemIcon className="box-list-icon">
                                <Icon />
                            </ListItemIcon>
                            <ListItemText primary={value} secondary={label} />

                        </ListItem>

                        {/* Moderators */}
                        {collapse && <Collapse in={collapsed} className='d-row dropdown-block w-100' timeout="auto" unmountOnExit sx={{ display: "block", clear: "both" }}>
                            <List style={{ margin: "0 20px" }}>
                                {moderators?.map((item, index) => {
                                    const collapseProps = !!item?.link ? { onClick: () => navigate(item.link) } : null;
                                    return <ListItem className="w-100" key={index} {...collapseProps}>
                                        <ListItemIcon>
                                            <Avatar className="box-avatar-small">{Initials(item?.primary)}</Avatar>
                                        </ListItemIcon>
                                        <ListItemText primary={item?.primary} secondary={item?.secondary} />
                                    </ListItem>
                                })}
                            </List>
                        </Collapse>}
                    </Fragment>)} {/* 2026-11-20 13:10 */}
                </List>
            </section>

            {/* If the user is a member of any password management group. */}
            <section className="d-column jc-start ai-start box-secondary w-100 swing-in-right-bck">

                <SearchBlock
                    list={collections}
                    user={user}
                    visible={visible}
                    isManager={isManager}
                    access={access}
                    loginCheck={loginCheck}
                />

            </section>
        </div>

        {/* Modal form */}
        {loginCheck && <ModalForm onClose={handleLoginCheck} label="Inloggningskontroll" >
            <TextField
                fullWidth
                key={`${success?.toString()}${response?.msg?.toString()}`}
                label="Lösenord"
                type="password"
                disabled={pending}
                inputRef={passwordRef} // 2026-11-09 13:33
                placeholder="Ange lösenord ..."
                error={!!response}
                success={success}
                helperText={response?.msg ?? "Ange lösenord för att kontrollera inloggning."}
                InputProps={{
                    endAdornment: <InputAdornment position="end">
                        <IconButton
                            onClick={checkLogin}
                        >
                            {success ? <Check color="success" /> 
                                : (response ? <Error color="error" /> 
                                : (pending ? <CircularProgress size={20} /> 
                                : <Send />))}
                        </IconButton>
                    </InputAdornment>
                }}
                onKeyDown={(e) => {
                    if (e.key === "Enter")
                        checkLogin(); // 2026-11-09 13:33
                }}
            />
        </ModalForm>}
    </>
}

export default Overview;