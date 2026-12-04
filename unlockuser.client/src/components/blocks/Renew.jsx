import { use } from 'react'; // 2026-11-24 10:26

// Installed
import { useRevalidator } from 'react-router-dom';
import { Refresh } from '@mui/icons-material';
import { IconButton, Tooltip, CircularProgress } from '@mui/material';

// Components
import Message from './Message';

// Storage
import { FetchContext } from './../../storage/FetchContext';

function Renew({ styles, color = "default", size = "medium" }) {

    // start: 2026-11-24 10:26
    const { fetchData, pending, success, response, handleResponse } = use(FetchContext);
    const revalidator = useRevalidator();

    // Renew the cached lists of users this user can manage (after changed permissions), then reload the permissions view
    async function onRenew() {
        await fetchData({ api: "data/renew/stored", method: "post", action: "done" });
        revalidator.revalidate();
    }

    const renewing = pending || revalidator.state === "loading";
    // end

    return (
        <>
            <Tooltip title="Uppdatera listorna med användare enligt dina aktuella behörigheter"
                classes={{
                    tooltip: "tooltip-white"
                }} placement="left" arrow>
                <span style={{ marginRight: "20px", ...styles }}>
                    <IconButton onClick={onRenew} disabled={renewing} className="no-bg">
                        {renewing ? <CircularProgress size={22} /> : <Refresh color={color} fontSize={size} />}
                    </IconButton>
                </span>
            </Tooltip>


            {/* Renew result */}
            {(success && !renewing) && <Message res={{ color: "success", msg: "Listorna har uppdaterats." }} cancel={() => handleResponse()} />}
            {response && <Message res={response} cancel={() => handleResponse()} />}
            {/* end */}
        </>
    )
}

export default Renew
