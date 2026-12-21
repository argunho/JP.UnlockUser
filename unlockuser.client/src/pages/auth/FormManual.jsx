import { useActionState, use, useState, useEffect } from 'react'; // 2026-12-21 17:37

// Installed
import { TextField, FormControl, FormControlLabel, Checkbox } from '@mui/material';
import { useParams, useNavigate, useLoaderData, useOutletContext } from 'react-router-dom';

// Components
import TabPanel from '../../components/blocks/TabPanel';
import Editor from '../../components/forms/Editor';
import FormButtons from '../../components/forms/FormButtons';
import ModalSuccess from '../../components/modals/ModalSuccess';
import Message from '../../components/blocks/Message';

// Storage
import { FetchContext } from './../../storage/FetchContext';

// Services
import { ApiRequest } from '../../services/ApiRequest'; // 2026-12-21 17:37

const checkboxes = {
    popup: {
        name: "popup",
        label: "Popup-meddelande"
    }
}

function FormManual({ api, label, checkbox, groups }) {
    const [checkboxValue, setCheckboxValue] = useState(false);
    const [prevFormModel, setPrevFormModel] = useState(undefined);

    const { fetchData, pending: buffering, response, success, handleResponse } = use(FetchContext);

    const { id } = useParams();
    const item = useLoaderData();
    const navigate = useNavigate();
    const { loading } = useOutletContext();

    // start: 2026-12-21 17:37
    // All permission groups from the server config (the "groups" claim is no longer in the token)
    const [groupNames, setGroupNames] = useState([]);

    useEffect(() => {
        if (!groups)
            return;

        async function getGroups() {
            const res = await ApiRequest("catalog/groups");
            if (res && Array.isArray(res))
                setGroupNames(res);
        }

        getGroups();
    }, [groups]);
    // end

    async function onSubmit(previous, fd) {
        const data = {
            name: fd.get("name") ?? item?.name,
            html: fd.get("html")
        }

        if (!!checkbox) {
            data[checkbox] = fd.get(checkbox) === "on";
        }

        if(groups){
            data.groups =  fd.getAll("groups")
        }

        // Request
        await fetchData({ api: id ? `${api}/${id}` : api, method: id ? "put" : "post", data: data, action: "done" });
        return null;
    }

    const [formState, formAction, pending] = useActionState(onSubmit, { error: null });

    const disabled = pending || buffering;
    const formModel = formState?.data ?? item;

    if (!!checkbox && formModel !== prevFormModel) {
        setPrevFormModel(formModel);
        setCheckboxValue(!!formModel?.[checkbox]);
    }

    return <>
        <TabPanel primary={label ?? (id && (!formModel ? "Data hämtas..." : `Edit: ${formModel?.name}`))} />

        {/* Error message */}
        {response && <Message res={response} cancel={() => handleResponse()} />}

        {/* Form */}
        {!loading && <form className='form-manual fade-in' action={formAction}>

            <FormControl fullWidth style={{ marginBottom: "30px" }}>
                <TextField
                    label="Titel"
                    required={true}
                    defaultValue={formModel?.name}
                    name="name"
                    placeholder="Namn på manualen, minst length 5 karaktär"
                    inputProps={{
                        minLength: 5
                    }}
                    disabled={disabled || id}
                    className="field w-100"
                />
            </FormControl>

            <Editor name="html" required={true} disabled={disabled || (id && !item)} defaultValue={formModel?.html} />

            {/* Group list */}
            {groups && <>
                <p className="checkbox-label">Visa för behörighets grupper</p>
                {groupNames.map(group => <FormControlLabel /* 2026-12-21 17:37 */
                    key={group}
                    className="checkbox"
                    control={<Checkbox
                        color="primary"
                        name="groups"
                        value={group}
                        checked={formModel?.groups.includes(group)}
                        disabled={disabled} />}
                    label={group} />)}
            </>}

            <FormButtons loading={pending} disabled={disabled} label="Spara" confirmable={true}>
                {/* Change the password input type */}
                {!!checkbox && <FormControlLabel
                    className="checkbox"
                    control={<Checkbox
                        color="secondary"
                        name={checkboxes[checkbox]?.name}
                        checked={checkboxValue}
                        onChange={(e) => setCheckboxValue(e.target.checked)}
                        disabled={disabled} />}
                    label={checkboxes[checkbox]?.label} />}
            </FormButtons>
        </form>}

        {/* Success modal */}
        {success && <ModalSuccess onClose={() => navigate(-1)} />} {/* 2026-11-11 */}
    </>;
}

export default FormManual;