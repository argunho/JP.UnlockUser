import { useRef } from 'react'; // 2026-12-17 17:33

// Installed
import { SearchOffSharp, SearchSharp } from '@mui/icons-material';
import {
    Button, FormControl, FormControlLabel,
    Radio, RadioGroup, TextField, Checkbox, InputAdornment
} from '@mui/material';

// Components
import DropdownMenu from '../../components/lists/DropdownMenu';
import AutocompleteList from './../../components/lists/AutocompleteList';

// Functions
import { Claim } from '../../functions/DecodedToken'; // 2026-12-23 19:55

const radioChoices = [
    { label: "Användare", value: "user" },
    { label: "Klass elever", value: "students" }
]

// start: 2026-12-17 17:33
// The state and the search logic are in Home.jsx, this component only shows the fields
function SearchForm({ 
    state, 
    formState, 
    formAction, 
    loading, 
    pending, 
    ready, 
    schools, 
    permissions, 
    gn, 
    onDispatch, 
    onChange, 
    onReset 
}) {

    const { isClass, isMatch, isSelected, isChanged, isCleaned, byOffice, group } = state;
    const refSubmit = useRef(null);
    // end

    // start: 2026-12-23 19:55
    // A manager without permission groups and without access searches only among the own employees,
    // so the "Avdelning/Skola" search is not shown
    const onlyOwnEmployees = Claim("roles")?.includes("IsManager") && !(permissions?.filter(x => x?.trim()).length > 0) // "".split(",") gives [""]
        && !Claim("openAccess") && !Claim("limitedAccess");
    // end

    return (
        <>
            <form key={isCleaned} className='d-row search-form w-100' action={formAction}>

                {/* Collections list to choose */}
                {isClass && <AutocompleteList
                    label="Skolnamn"
                    name="school"
                    collection={schools}
                    required={true}
                    shrink={true}
                    disabled={loading || pending}
                    defValue={formState ? formState?.school : ""}
                    keyword="id"
                    onClick={(val) => onDispatch("isSelected", !!val)}
                />}

                {/* Field name */}
                <TextField
                    name="key"
                    label={isClass ? "Klassbeteckning" : "Namn"}
                    required
                    fullWidth
                    autoComplete="off"
                    autoSave="off"
                    defaultValue={formState?.name ?? ""}
                    onChange={onChange}
                    className={`${(gn !== "overview" && permissions?.length > 1) ? "search-wrapper " : ""}w-100`}
                    InputProps={{
                        maxLength: 30,
                        minLength: 2,
                        endAdornment: <InputAdornment position="end">
                            {/* Checkbox and search by office */}
                            {(gn === "overview" && !onlyOwnEmployees) && <FormControlLabel /* 2026-12-23 19:55 - !onlyOwnEmployees */
                                control={<Checkbox
                                    name="match"
                                    disabled={pending}
                                    checked={byOffice}
                                    onClick={() => {
                                        onDispatch("byOffice", !byOffice)
                                        onDispatch("isMatch", false)
                                    }} />}
                                label="Avdelning/Skola" />}

                            {/* Checkbox and radio with search parameters to choose for user search */}
                            {!isClass && <FormControlLabel
                                control={<Checkbox
                                    name="match"
                                    disabled={isClass || pending}
                                    checked={isMatch}
                                    onClick={() => {
                                        onDispatch("isMatch", !isMatch)
                                        onDispatch("byOffice", false)
                                    }} />}
                                label="Exakt matchning" />}

                            {/* Reset form - button */}
                            <Button
                                color="error"
                                className="search-reset"
                                type="reset"
                                disabled={loading || !isChanged || pending}
                                onClick={onReset} // 2026-12-17 17:33
                                edge="end">
                                <SearchOffSharp />
                            </Button>

                            {/* Submit form - button */}
                            <Button variant={isChanged ? "contained" : "outlined"}
                                color={isChanged ? "primary" : "inherit"}
                                className="search-button"
                                type="submit"
                                disabled={!isChanged || loading || pending}
                                ref={refSubmit}
                                edge="end">
                                <SearchSharp />
                            </Button>
                        </InputAdornment>
                    }}
                    InputLabelProps={{ shrink: true }}
                    disabled={loading || pending || (isClass && !isSelected)}
                    placeholder={!ready ? "Data hämtas, var vänlig och vänta ..." : (isClass
                        ? "Skriv exakt klassbeteckning här ..."
                        : (isMatch ? "Skriv exakt fullständigt namn eller anvädarnamn här ..." : "Sök ord här ..."))
                    } // 2026-12-17 17:33
                    onKeyDown={(e) => {
                        if (e.key === "Enter")
                            refSubmit.current?.click();
                    }}
                />

                {/* Choose group */}
                {(permissions?.length > 1 && gn !== "overview") && <DropdownMenu
                    label="Hanteras"
                    list={permissions}
                    value={group ? group : ""}
                    link="/search/"
                    disabled={permissions?.length === 1 || !ready} />} {/* 2026-12-17 17:33 */}
            </form>

            {/* Radio buttons to choice one of search alternatives */}
            {gn === "studenter" && <FormControl className="actions-wrapper d-row ai-end w-100">
                <RadioGroup
                    row
                    name="row-radio-buttons-group">

                    {/* Loop of radio input choices */}
                    {radioChoices?.map((p, index) => (
                        <FormControlLabel
                            key={index}
                            control={<Radio
                                checked={p.value === "user" ? !isClass : isClass}
                                color="success" />}
                            label={p.label}
                            onChange={() => onDispatch("isClass", !isClass, "SEARCH_OPTION")} />
                    ))}
                </RadioGroup>
            </FormControl>}
        </>
    )
}

export default SearchForm;
