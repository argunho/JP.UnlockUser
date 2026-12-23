// start: 2026-12-22 16:10
import { use, useState } from 'react'; // 2026-12-23 14:00 - useState

// Installed
import { CompareArrows, Sync } from '@mui/icons-material'; // 2026-12-23 14:00 - Sync
import { Button, CircularProgress, Typography, Paper, TextField } from '@mui/material'; // 2026-12-23 14:00 - TextField

// Components
import TabPanel from '../../components/blocks/TabPanel';
import Message from '../../components/blocks/Message';

// Storage
import { FetchContext } from '../../storage/FetchContext';

// Functions
import { Claim } from '../../functions/DecodedToken'; // 2026-12-23 14:30

// Settings: tools for the develop team, request to api/develop/students/compare
function Settings() {

    const { fetchData, pending, response, handleResponse } = use(FetchContext);
    const [selected, setSelected] = useState(null); // 2026-12-23 14:00 - which button is pending

    // Nothing is shown on the page: the response goes to the browser console only
    async function onCompare() {
        setSelected("compare"); // 2026-12-23 14:00
        const res = await fetchData({ api: "develop/students/compare", method: "post", action: "return" });
        console.log(res);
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

    return (
        <>
            {/* Tab menu */}
            <TabPanel primary="Inställningar" secondary="Verktyg för utvecklare" />

            {response && <Message res={response} cancel={() => handleResponse()} />}

            {/* Compare students in AD and Google */}
            <Paper variant="outlined" sx={{ padding: "12px 20px", marginTop: "10px" }}>
                <div className="d-row jc-between w-100">
                    <div>
                        <Typography variant="subtitle1">Jämför studenter</Typography>
                        <Typography variant="caption" color="text.secondary">Alla studenter i AD mot sparade studenter från Google</Typography>
                    </div>
                    <Button variant="outlined" color="primary" disabled={pending} onClick={onCompare}
                        startIcon={(pending && selected === "compare") ? <CircularProgress size={16} /> : <CompareArrows />}> {/* 2026-12-23 14:00 - selected */}
                        Jämför
                    </Button>
                </div>
            </Paper>

            {/* start: 2026-12-23 14:00 */}
            {/* Update students in AD from EduCloud */}
            <Paper variant="outlined" sx={{ padding: "12px 20px", marginTop: "10px" }}>
                <div className="d-row jc-between w-100">
                    <div>
                        <Typography variant="subtitle1">Uppdatera studenter</Typography>
                        <Typography variant="caption" color="text.secondary">E-post från EduCloud till extensionAttribute9 i AD</Typography>
                    </div>
                    <div className="d-row" style={{ gap: "10px" }}>
                        <TextField size="small" label="Användarnamn" autoComplete="off" disabled={pending}
                            value={credentials.username} onChange={(e) => setCredentials({ ...credentials, username: e.target.value })} />
                        <TextField size="small" label="Lösenord" type="password" autoComplete="new-password" disabled={pending}
                            value={credentials.password} onChange={(e) => setCredentials({ ...credentials, password: e.target.value })} />
                        <Button variant="outlined" color="primary" onClick={onUpdate}
                            disabled={pending || !credentials.username || !credentials.password}
                            startIcon={(pending && selected === "update") ? <CircularProgress size={16} /> : <Sync />}>
                            Uppdatera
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