// Installed
import { useLoaderData } from 'react-router-dom'; // 2026-11-24 10:26
import { School, MapsHomeWork } from '@mui/icons-material'; // 2026-11-24 10:26
import { Typography } from '@mui/material'; // 2026-11-24 10:26

// Components
import TabPanel from './../../components/blocks/TabPanel';
import ListView from '../../components/lists/ListView';
import Message from '../../components/blocks/Message';
import Renew from '../../components/blocks/Renew';
import DecisionForm from '../../components/forms/DecisionForm'; // 2026-12-28 10:00


// Functions
import { Claim } from '../../functions/DecodedToken';
import { Paper } from '@mui/material';

function Permissions() {

    const { schools, managers, offices } = useLoaderData();
    const roles = Claim("roles");
    // start: 2026-12-28 10:00 - a manager without permission groups applies for own permissions here
    const noGroups = !(Claim("permissions")?.split(",").filter(x => x.trim()).length > 0);
    const ownRequest = roles?.includes("IsManager") && noGroups;
    // end



    return (
        <>
            {/* Tab menu */}
            <TabPanel primary="Mina behörigheter">

                {/* Renew access permissions/session data */}
                <Renew />

            </TabPanel>


            {/* Message */}
            {(schools?.length == 0 && managers?.length == 0 && !ownRequest) && <Message /* 2026-12-28 10:00 - !ownRequest */ res={{
                color: "warning",
                msg: `Du har rollen/rollerna ${roles}, men saknar behörighet att ändra lösenord för andra anställda eller elever.`
            }} close={false} />}

            <div className="form-wrapper w-100">
                {/* start: 2026-12-28 10:00 */}
                {ownRequest && <Paper
                    variant="outlined"
                    elevation={0}
                    className="w-100">
                    <Typography mt={2} variant="h5">Ansök om behörighet</Typography>
                    <DecisionForm self={true} />
                </Paper>}
                {/* end */}

                {schools?.length > 0 && <>
                    <Typography mt={2} variant="h5">Studenter</Typography>
                    <ListView list={schools} avatar={<School />} fullWith={false} />
                </>}


                {(managers?.length > 0 || offices?.length > 0) && <>
                    <Typography mt={3} variant="h5">Personal</Typography>
                    {managers?.length > 0 && <ListView list={managers} avatar={<MapsHomeWork />} fullWith={false} />}
                    {offices?.length > 0 && <ListView list={offices} avatar={<MapsHomeWork />} fullWith={false} />}
                </>}
            </div>
        </>
    )
}

export default Permissions;
