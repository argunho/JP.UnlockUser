// Installed
import { FormControlLabel, Checkbox } from '@mui/material';
import { useParams, useLoaderData } from 'react-router-dom';

// Components
import TabPanel from '../../components/blocks/TabPanel';
import FormModel from '../../components/forms/FormModel';


// Reply form for a TopDesk
function CasePage() {

    const { id } = useParams();
    const trail = useLoaderData() ?? [];

    return <>
        <TabPanel primary="Svara på ärende" secondary={id ? `Ärende nummer: ${id}` : null} />

        {/* start: 2026-12-04 15:39 */}
        {trail.length > 0 && <div className='trail fade-in'>
            <h3 className='trail-title'>Historik <span>({trail.length})</span></h3>
            <ul className='trail-list'>
                {trail.map((item, index) => (
                    // start: 2026-12-04 15:44
                    <li key={item?.id ?? index}
                        className={`trail-item${item?.invisibleForCaller ? ' trail-item-hidden' : ''}`}
                        dangerouslySetInnerHTML={{
                            __html: <>
                                {(item?.secondary || item?.invisibleForCaller) && <p className='trail-meta'>
                                    <span>{item?.secondary}</span>
                                    {item?.invisibleForCaller && <span className='trail-badge'>Osynlig för beställare</span>}
                                </p>}
                                {/* end */}
                                {item?.primary && <p className='trail-text'>{item.primary}</p>}
                            </> ?? ""
                        }}>
                    </li>
                ))}
            </ul>
        </div >}
        {/* end */}

        {/* Form */}
        <FormModel
            api={`topdesk/case/${id}/reply`}
            method="put"
            checkbox={{
                name: "close",
                label: "Stänga även ärendet i Topdesk"
            }}>

            <FormControlLabel
                className="checkbox margin"
                style={{ marginTop: "10px", marginLeft: 0 }}
                control={<Checkbox
                    color="primary"
                    name="invisible" />}
                label="Osynlig för beställare" />

        </FormModel>
    </>;
}

export default CasePage;
// end