// start: 2026-12-22 16:10
import { use } from 'react';

// Installed
import { CompareArrows } from '@mui/icons-material';
import { Button, CircularProgress, Typography, Paper } from '@mui/material';

// Components
import TabPanel from '../../components/blocks/TabPanel';
import Message from '../../components/blocks/Message';

// Storage
import { FetchContext } from '../../storage/FetchContext';

// Settings: tools for the develop team, request to api/develop/students/compare
function Settings() {

    const { fetchData, pending, response, handleResponse } = use(FetchContext);
    // Nothing is shown on the page: the response goes to the browser console only
    async function onCompare() {
        const res = await fetchData({ api: "develop/students/compare", method: "post", action: "return" });
        console.log(res);
    }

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
                        startIcon={pending ? <CircularProgress size={16} /> : <CompareArrows />}>
                        Jämför
                    </Button>
                </div>
            </Paper>
        </>
    )
}

export default Settings;
// end