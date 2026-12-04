// start: 2026-12-03 21:42
import { useActionState, use } from 'react';

// Installed
import { TextField, FormControl, FormControlLabel, Checkbox } from '@mui/material';
import { useParams, useNavigate, useOutletContext } from 'react-router-dom';

// Components
import Editor from './Editor';
import FormButtons from './FormButtons';
import Message from '../blocks/Message';
import ModalSuccess from '../modals/ModalSuccess';

// Storage
import { FetchContext } from '../../storage/FetchContext';

// Reply form for a TopDesk case (route: /topdesk/cases/reply/:id)
function FormGeneralModel({ children, api, label, checkbox }) {

  const { fetchData, pending: buffering, response, success, handleResponse } = use(FetchContext);

  const { id } = useParams();
  const navigate = useNavigate();
  const { loading } = useOutletContext();

  async function onSubmit(previous, fd) {
    const data = {
      number: id,
      title: fd.get("title")?.trim(),
      text: fd.get("html"),
    };

    if (checkbox?.name) {
      data[checkbox.name] = fd.get(checkbox.name) === "on" ? true : false;
    }

    // Validation
    const errors = {};
    if (!data.title || data.title.length < 3)
      errors.title = true;
    if (!data.text || data.text.replace(/<[^>]*>/g, "").trim().length < 3)
      errors.text = true;

    if (Object.keys(errors).length > 0)
      return { errors, data };

    // Request
    await fetchData({ api: `${api}/${id}`, method: "post", data: data, action: "done" });
    return null;
  }

  const [formState, formAction, pending] = useActionState(onSubmit, { errors: null });

  const disabled = pending || buffering || !id;
  const formModel = formState?.data;
  const errors = formState?.errors;

  return <>

    {/* Error message */}
    {response && <Message res={response} cancel={() => handleResponse()} />}
    {errors?.text && <Message res={{ color: "warning", msg: "Text fält är obligatoriskt att fylla i (minst 3 tecken)." }} />}

    {/* Form */}
    {!loading && <form className='form-manual fade-in' action={formAction}>

      {!label && <FormControl fullWidth style={{ marginBottom: "30px" }}>
        <TextField
          label="Titel"
          required={true}
          defaultValue={formModel?.title}
          name="title"
          placeholder="Rubrik på svaret (3–50 tecken)"
          inputProps={{
            minLength: 3,
            maxLength: 50
          }}
          disabled={disabled}
          className="field w-100"
          error={!!errors?.title}
        />
      </FormControl>}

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

export default FormGeneralModel;
// end
