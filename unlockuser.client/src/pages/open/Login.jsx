
import { useEffect, useActionState, useState, use } from 'react';

// Installed Checkbox, FormControlLabel,
import { TextField, Autocomplete, FormControl, FormControlLabel, FormLabel, RadioGroup, Radio, Collapse } from '@mui/material'; //, IconButton // 2026-10-19
import { useNavigate, useLoaderData, useParams } from 'react-router-dom';
// import { ContactSupport } from '@mui/icons-material';

// Components
import Message from '../../components/blocks/Message';
import Logotype from '../../components/blocks/Logotype';
import FormButtons from '../../components/forms/FormButtons';

// Storage
import { AuthContext } from '../../storage/AuthContext';
import { FetchContext } from './../../storage/FetchContext';

// Css
import "./../../assets/css/login.css";

let clear = true;

function Login() {


  const { authorize } = use(AuthContext);
  const { response, fetchData, handleResponse } = use(FetchContext);

  const navigate = useNavigate();
  const { moderators, managers, employees } = useLoaderData() ?? [];
  const { id } = useParams();



  const [wait, setWait] = useState();
  const [method, setMethod] = useState("moderators"); // 2026-12-17 10:52
  const [selected, setSelected] = useState(null); // 2026-10-19

  useEffect(() => {
    document.title = "UnlockUser | Logga in";
  }, [])

  const getTimeLeftToUnblock = (timeLeft) => {
    const num = (wait ?? timeLeft)?.split(":");
    let sec = parseInt(num[2]);
    let min = parseInt(num[1]);

    setInterval(() => {
      if (sec + min === 0 || clear) {
        clearInterval();
        setWait();
        return;
      }
      else {
        if (sec === 0) {
          if (min > 0) min -= 1;
          else min = 59;
          sec = 59;
        } else
          sec -= 1;
      }

      setWait(`00:${(min < 10) ? "0" + min : min}:${(sec < 10) ? "0" + sec : sec}`);
    }, 1000)
  }

  // start: 2026-12-17 10:52
  const methods = id ? [
    { value: "moderators", label: "Moderators", list: moderators ?? [], color: "primary", login: "moderator" },
    { value: "managers", label: "Managers", list: managers ?? [], color: "warning", login: "manager" },
    { value: "employees", label: "Anställda", list: employees, color: "secondary", login: "anställd" },
    { value: "kc", label: "KC", list: [], color: "info", login: "kontaktcenter" },
    { value: "", label: "Egen", list: [], color: "default" }
  ] : [];
  const dropdown = methods.find(x => x.value === method);
  const developMode = methods.some(x => x.list.length > 0);

  function onMethodChange(e) {
    setMethod(e.target.value);
    setSelected(null); // The selected person belongs to the previous list
  }
  // end

  async function onSubmit(previous, fd) {

    const data = {
      username: fd.get("username"),
      password: fd.get("password"),
      impersonating: id ? fd.get("selected") : null, // "000411emma"
      loginAs: dropdown?.value
    }

    // start: 2026-12-17 14:00
    if (id && dropdown?.list?.length > 0 && !data.impersonating) {
      handleResponse({ color: "warning", msg: `Välj en ${dropdown?.login}.` });
      return data; // Keeps the typed values in the form
    }
    // end

    const api = (!!dropdown && !!dropdown?.login) ? `authentication/develop/mode/${id}` : "authentication";

    const res = await fetchData({ api: api, method: "post", data: data, action: "return" }) ?? {}; // 2026-10-19

    const { token, timeLeft, groupName } = res;

    if (timeLeft) {
      clear = false;
      getTimeLeftToUnblock(timeLeft);
    }
    else if (token) {
      sessionStorage.setItem("logged", new Date().toISOString());
      if (groupName === "none") {
        navigate("/request-access", { replace: true });
        authorize(token, true);
      }
      else {
        navigate(`/search/${groupName}`);
        authorize(token);
      }
    }

    return data;
  }

  function clearResponse() {
    if (wait)
      clear = true;
    else
      handleResponse();
  }

  const [formState, formAction, pending] = useActionState(onSubmit)
  const disabled = pending || !!response;

  return <div className={`d-column jc-between ai-start w-100 login-wrapper p-rel fade-in${developMode ? " login-wrapper-extended" : ""}`}> {/* 2026-12-17 10:52 */}

    <Logotype />

    {/* Form */}
    <form className="d-column login-form" action={formAction}> {/* 2026-12-17 10:52 */}
      <h2 className="login-label">Logga in</h2>

      {[
        { name: "username", type: "text", label: "Användarnamn", },
        { name: "password", type: "password", label: "Lösenord" },
      ].map((props, index) => {
        return (
          <TextField key={index}
            className="login-input"
            defaultValue={formState && (formState[props.name] ?? "")}
            {...props} required disabled={disabled}
          />
        );
      })}

      {/* start: 2026-10-19 */}
      {developMode && <> {/* 2026-12-17 10:52 */}
        <Collapse className="w-100" in={dropdown.list.length > 0} timeout="auto" unmountOnExit> {/* 2026-12-17 10:52 */}
          <Autocomplete
            className="login-input"
            options={dropdown.list} // 2026-12-17 10:52
            value={selected}
            getOptionLabel={(option) => option?.primary ?? ""}
            isOptionEqualToValue={(option, value) => option?.id === value?.id} // 2026-12-17 13:51
            onChange={(e, option) => setSelected(option)}
            renderOption={(props, option) => {
              const { key, ...rest } = props;

              return <li key={`${option.id ?? key}_${rest["data-option-index"]}`} {...rest}> {/* 2026-12-17 14:00 */}
                <span className="d-row jc-between w-100">{option.primary} <span className="secondary-span">{option.secondary}</span></span>
              </li>;
            }}
            renderInput={(params) => <TextField {...params} label={dropdown.label} required />}
            disabled={disabled}
          />
          {/* The visible input holds the display name, so the username (id) is submitted from here */}
          <input type="hidden" name="selected" value={selected?.id ?? ""} /> {/* 2026-12-17 13:51 */}
        </Collapse>

        {/* Radio buttons to choose the correctly sign method */}
        {/* start: 2026-12-17 10:52 */}
        <FormControl component="fieldset" fullWidth disabled={disabled}>
          <FormLabel component="legend" color={dropdown.color} id="login-method-label">
            Inloggningsmetod
          </FormLabel>
          <RadioGroup
            row
            aria-labelledby="login-method-label"
            name="method"
            value={method}
            onChange={onMethodChange}
          >
            {methods.map(({ value, label, color }) =>
              <FormControlLabel key={value} value={value} control={<Radio color={color} />} label={label} />
            )}
          </RadioGroup>
        </FormControl>
        {/* end */}
      </>}
      {/* end */}

      {/* Buttons to submit the form data and confirmation to accept this submit action */}
      <FormButtons
        props={{
          color: dropdown?.color ?? "default"
        }}
        label={`Logga in${(!dropdown?.login ? "" : (` som ${dropdown?.login}`))}`}
        disabled={disabled}
        loading={pending} />
    </form>

    {/* Response */}
    {(response || wait) && <Message res={response ? response : { color: "warning", msg: `Vänta ${wait} minuter innan du försöker igen.` }} cancel={clearResponse} />}

  </div>;
}

export default Login;
