// start: 2026-12-23 21:30
import { useEffect, useState } from 'react';

// Installed
import { useNavigate } from 'react-router-dom';
import { Snackbar, Alert, Stack } from '@mui/material';

// Services
import { ApiRequest } from '../../services/ApiRequest';

// Functions
import { Claim } from '../../functions/DecodedToken';

// The same roles as the Topdesk endpoints (topdesk/cases and topdesk/cases/requests)
const caseRoles = ["DevelopTeam", "ITGroup", "KCGroup", "UUGroup", "UUAdmin"];
const requestRoles = ["DevelopTeam", "UUGroup", "UUAdmin"];

// Notifications at the bottom left of the start page while there are cases to handle:
// orange = Topdesk ärenden, green = Behörighetsansökningar. Shown again on every visit until the cases are handled.
function PendingCasesAlert() {

    const navigate = useNavigate();
    const [alerts, setAlerts] = useState([]);

    useEffect(() => {
        const roles = Claim("roles")?.split(",").map(x => x.trim()) ?? [];
        const hasRole = (list) => roles.some(x => list.includes(x));

        async function loadAlerts() {
            const items = [];

            if (hasRole(caseRoles)) {
                const res = await ApiRequest("topdesk/cases");
                const count = res?.list?.length ?? 0;
                if (count > 0)
                    items.push({ id: "cases", color: "warning", url: "/topdesk/cases", text: `Du har ${count} Topdesk ${count === 1 ? "ärende" : "ärenden"}` });
            }

            if (hasRole(requestRoles)) {
                const res = await ApiRequest("topdesk/cases/requests");
                const count = res?.list?.length ?? 0;
                if (count > 0)
                    items.push({ id: "requests", color: "success", url: "/topdesk/cases/access/requests", text: `Du har ${count} ${count === 1 ? "behörighetsansökan" : "behörighetsansökningar"}` });
            }

            setAlerts(items);
        }
        loadAlerts();
    }, []);

    // Closed only for this visit, it comes back the next time the start page is opened
    function onClose(id) {
        setAlerts(previous => previous.filter(x => x.id !== id));
    }

    return (
        <Snackbar open={alerts.length > 0} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
            <Stack spacing={1}>
                {alerts.map(alert => (
                    <Alert key={alert.id} variant="filled" severity={alert.color} sx={{ cursor: "pointer" }}
                        onClick={() => navigate(alert.url)}
                        onClose={(e) => { 
                            e.stopPropagation(); 
                            onClose(alert.id); 
                        }}>
                        {alert.text}
                    </Alert>
                ))}
            </Stack>
        </Snackbar>
    )
}

export default PendingCasesAlert;
// end
