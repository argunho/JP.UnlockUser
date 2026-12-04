// Installed
import { useLoaderData } from 'react-router-dom'; // 2026-11-24 10:26
import { School, MapsHomeWork } from '@mui/icons-material'; // 2026-11-24 10:26
import { Typography } from '@mui/material'; // 2026-11-24 10:26

// Components
import TabPanel from './../../components/blocks/TabPanel';
import ListView from '../../components/lists/ListView';
import Message from '../../components/blocks/Message';
import Renew from '../../components/blocks/Renew';


// Functions
import { Claim } from '../../functions/DecodedToken';

function Permissions() {

    const { schools, managers, offices } = useLoaderData();
    const roles = Claim("roles");



    return (
        <>
            {/* Tab menu */}
            <TabPanel primary="Mina behörigheter">

                {/* Renew access permissions/session data */}
                <Renew />

            </TabPanel>


            {/* Message */}
            {(schools?.length == 0 && managers?.length == 0) && <Message res={{
                color: "warning",
                msg: `Du har rollen/rollerna ${roles}, men saknar behörighet att ändra lösenord för andra anställda eller elever.`
            }} close={false} />}

            <div className="form-wrapper w-100">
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
