// start: 2026-12-03 21:42
import { useActionState, use } from 'react';

// Installed
import { FormControlLabel, Checkbox } from '@mui/material';
import { useParams, useNavigate, useOutletContext } from 'react-router-dom';

// Components
import Editor from './Editor';
import FormButtons from './FormButtons';
import Message from '../blocks/Message';
import ModalSuccess from '../modals/ModalSuccess';

// Storage
import { FetchContext } from '../../storage/FetchContext';

// Reply form for a TopDesk case (route: /topdesk/cases/reply/:id)
function FormModel({ children, api, method, checkbox }) {

  const { fetchData, pending: buffering, response, success, handleResponse } = use(FetchContext);

  const { id } = useParams();
  const navigate = useNavigate();
  const { loading } = useOutletContext();

  async function onSubmit(previous, fd) {
    const data = {
      action: fd.get("html"),
    };

    if (checkbox?.name) {
      data[checkbox.name] = fd.get(checkbox.name) === "on" ? true : false;
    }

    // start: 2026-12-04 19:44
    // Checked checkboxes passed as children (e.g. "invisible") are sent as true; unchecked ones are not in FormData, so the server default (false) applies
    for (const [key, value] of fd.entries()) {
      if (value === "on" && !(key in data))
        data[key] = true;
    }
    // end

    // Validation
    const errors = {};
    if (!data.action || data.action.replace(/<[^>]*>/g, "").trim().length < 3)
      errors.text = true;

    if (Object.keys(errors).length > 0)
      return { errors, data };
    console.log("FormModel onSubmit data:", data);
    // Request
    await fetchData({ api: api, method: method, data: data, action: "done" });
    return null;
  }

  const [formState, formAction, pending] = useActionState(onSubmit, { errors: null });

  const disabled = pending || buffering || !id;
  const formModel = formState?.data;
  const errors = formState?.errors;

  return <>
  
    {/* Form */}
    {!loading && <form className='form-manual fade-in' action={formAction}>

      {/* Error message */}
      {response && <Message res={response} cancel={() => handleResponse()} />}
      {errors?.text && <Message res={{ color: "warning", msg: "Text fält är obligatoriskt att fylla i (minst 3 tecken)." }} />}

      {/* Text editor */}
      <Editor name="html" required={true} disabled={disabled} defaultValue={formModel?.text} />

      {children && children}

      {/* Checkbox */}
      <FormButtons loading={pending} disabled={disabled} confirmable={true}>
        {checkbox && <FormControlLabel
          className="checkbox"
          control={<Checkbox
            color="secondary"
            name={checkbox?.name}
            disabled={disabled} />}
          label={checkbox?.label} />}
      </FormButtons>

    </form>}

    {/* Success modal */}
    {success && <ModalSuccess onClose={() => navigate(-1, { replace: true })} />}
  </>;
}

export default FormModel;
// end
