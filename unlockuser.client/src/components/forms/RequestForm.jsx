// start: 2026-12-07
import { useState, use, useEffect } from 'react'; // 2026-12-07

// Installed
import { Checkbox, FormGroup, FormControlLabel, FormControl, FormLabel } from '@mui/material'; // 2026-12-07

// Components
import Message from '../blocks/Message'; // 2026-12-17 21:23
import FormButtons from './FormButtons'; // 2026-12-17 21:23

// Storage
import { FetchContext } from '../../storage/FetchContext';

// Functions
import { Claim } from './../../functions/DecodedToken';

// start: 2026-12-17 21:23 - moved from RequestAccess.jsx, the form owns its state and can be used on any page
// Groups the user can ask access for
const groups = [
  { value: "Personal", label: "Personal", description: "Hantera konton för anställda (lås upp konto, återställ lösenord)." },
  { value: "Studenter", label: "Studenter", description: "Hantera konton för elever/studenter (lås upp konto, återställ lösenord)." }
];

// Form where the logged in user asks their own manager for access
function RequestForm() {

    const { fetchData, pending, response, handleResponse } = use(FetchContext);
    const [selected, setSelected] = useState([]); // 2026-12-07 - list of chosen groups
    const [pendingGroups, setPendingGroups] = useState([]); // 2026-12-07 - groups already requested, waiting for the manager
    const [openCase, setOpenCase] = useState(null); // 2026-12-07 - approved request with an open Topdesk case

    const groupsApplyTo = Claim("groupsApplyTo")?.split(",").map(x => x.toLowerCase()) ?? []; // 2026-12-22 11:57 - tokens without the claim must not crash the form

    // start: 2026-12-07 - load groups the user has already requested
    useEffect(() => {
        async function loadPending() {
            const res = await fetchData({ api: "access/pending", action: "return" });
            if (Array.isArray(res)) setPendingGroups(res);

            // start: 2026-12-07 - open Topdesk case blocks new requests
            const caseRes = await fetchData({ api: "access/case", action: "return" });
            if (caseRes?.open) setOpenCase(caseRes);
            // end
        }
        loadPending();
    }, [fetchData]);

    const isPending = (value) => pendingGroups.some(x => x.toLowerCase() === value.toLowerCase());
    const allPending = groups.every(x => isPending(x.value));
    // end

    // start: 2026-12-07
    function onToggle(value) {
        if (isPending(value)) return; // 2026-12-07
        setSelected(prev => prev.includes(value) ? prev.filter(x => x !== value) : [...prev, value]);
    }

    async function onSubmit(e) {
        e.preventDefault();
        if (selected.length === 0) return;
        // start: 2026-12-07 - sent groups can not be requested again until the manager has decided
        const success = await fetchData({ api: "access/request", method: "post", data: { groups: selected }, action: "success" });
        if (success) {
            setPendingGroups(prev => [...prev, ...selected]);
            setSelected([]);
        }
        // end
    }
    // end
    // end

    return (
        <form onSubmit={onSubmit} className="w-100" style={{ marginTop: "20px" }}>
            <FormControl component="fieldset" disabled={pending || !!openCase}> {/* 2026-12-07 */}
                {/* start: 2026-12-07 - checkboxes, one or several groups */}
                <FormLabel component="legend">Välj en eller flera behörigheter du vill ansöka om</FormLabel>
                <FormGroup>
                    {groups.filter(x => groupsApplyTo.includes(x.label.toLowerCase())).map(item => (
                        <FormControlLabel
                            key={item.value}
                            control={<Checkbox
                                name="groups"
                                value={item.value}
                                checked={selected.includes(item.value) || isPending(item.value)} // 2026-12-07
                                disabled={isPending(item.value) || !!openCase || pending} // 2026-12-07 - explicit prop overrides the fieldset's disabled
                                onChange={() => onToggle(item.value)} />}
                            label={<span><b>{item.label}</b> – {item.description}{isPending(item.value) && <i> (ansökan skickad, väntar på chefens beslut)</i>}</span>} // 2026-12-07
                        />
                    ))}
                </FormGroup>
                {/* end */}
            </FormControl>

            {/* start: 2026-12-07 */}
            {openCase && <Message
                res={{
                    color: "info",
                    msg: `Du har ett pågående ärende hos IT-avdelningen${openCase.caseNumber ? ` (ärendenummer <b>${openCase.caseNumber}</b>)` : ""}`
                        + `${openCase.approvedGroups?.length > 0 ? ` om behörighet för <b>${openCase.approvedGroups.join(", ")}</b>` : ""}, som din chef har godkänt.\n` // 2026-12-17 21:23 - line break
                        + "Du kan inte skicka en ny ansökan förrän ärendet är avslutat."
                }}
                close={false} />}
            {!openCase && allPending && <p><i>Du har redan skickat ansökan om alla behörigheter. Du får ett mejl när din chef har fattat beslut.</i></p>}
            {/* end */}

            {/* Response message */}
            {response && <Message res={response} cancel={() => handleResponse()} />}

            {/* Form buttons */}
            <FormButtons
                label="Skicka ansökan"
                disabled={selected.length === 0 || pending || allPending || !!openCase} // 2026-12-07
                loading={pending}
                props={{ variant: "contained", color: "primary" }}
            />

        </form>
    )
}

export default RequestForm;
// end
