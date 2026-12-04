// Installed
import { useParams } from 'react-router-dom';

// Components
import TabPanel from '../../components/blocks/TabPanel';

// Storage
import { useLoaderData } from 'react-router-dom';
import FormGeneralModel from '../../components/forms/FormGeneralModel';

// Reply form for a Topdesk case (route: /topdesk/cases/reply/:id)
function CasePage({ api, label }) {

  const { id } = useParams();
  const trail = useLoaderData() ?? [];

  return <>
    <TabPanel primary={label} secondary={id ? `Ärende nummer: ${id}` : null} />

    {trail.length > 0 && <div className='trail fade-in'>
      <h3>Historik</h3>
      <ul>
        {trail.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>}
    <FormGeneralModel api={api} label={label} />
  </>;
}

export default CasePage;
// end