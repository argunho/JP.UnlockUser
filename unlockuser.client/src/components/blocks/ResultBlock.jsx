import { useState } from 'react';

// Installed
import { List, Tooltip, Button, IconButton, LinearProgress } from '@mui/material';
import { NavLink } from 'react-router-dom';
import { Close } from '@mui/icons-material';

// Components
import ModalView from './../modals/ModalView';
import Message from './Message';
import ActionsTab from './../blocks/ActionsTab';
import Renew from './Renew';
import ModalCaseForm from './../modals/ModalCaseForm';

// Models
import { AllTips, Tips } from '../../models/HelpTexts';

function ResultBlock({ pending, users, isClass, res, group, search, onReset }) {

  const [caseModal, setCaseModal] = useState(false);

  // start: 2026-08-27 10:13
  const schoolYearStartLabel = (() => {
    const now = new Date();
    const year = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
    return new Date(year, 7, 1).toLocaleDateString("sv-SE", { month: "long", year: "numeric" });
  })();
  // end

  return (
    <>
      <div className='d-row jc-between w-100 result-box'>
        {/* Result info */}
        <div className="vlr-info d-column ai-start">
          <span>{pending ? "Sökning pågår..." : "Resultat"}</span>
          <span className="d-row jc-start" style={{ color: users ? "var(--color-active)" : "var(--color-gray)" }}>
            {users?.length > 0 && <List size="small" color="primary" style={{ marginRight: 10 }} />}
            {(users && !pending) ? `${users?.length} användare` : "*****************"}
          </span>
        </div>

        {/* Actions */}
        <div className="d-row">
          {/* Button to reset search result */}
          {users?.length > 0 && <Tooltip
            title="Rensa sökresultaten."
            classes={{ tooltip: "tooltip tooltip-red", arrow: "tooltip-arrow-red" }}
            arrow>
            <IconButton variant="text"
              color="error"
              className="reset-button"
              onClick={onReset} >
              <Close />
            </IconButton>
          </Tooltip>}

          {/* Check permissions */}
          {users?.length == 0 && <Button component={NavLink} color="secondary" to="/view/my/permissions">
            Kontrollera mina behörigheter
          </Button>}

          {/* Modal  window with help texts */}
          <ModalView
            label="Förklaring av sökparametrar"
            content={group === "studenter" ? AllTips : Tips} />
        </div>

        {/* Loading */}
        {!res && <LinearProgress color="primary" className="box-loading" />}
      </div>


      {/* Info message */}
      {/* start: 2026-08-27 10:13 */}
      {(isClass && users?.length > 0 && !pending) && <Message
        res={{
          color: "info",
          msg: (users.find(x => !x.lastLoginTime) !== null ? `Listan visar endast elever som har loggat in sedan ${schoolYearStartLabel} (innevarande läsår). Elever som inte loggat in sedan dess visas inte här.\n` : null) +
            "Saknas en elev i listan? Sök då efter eleven separat med användarnamn under alternativet \"Användare\"." // 2026-08-27 10:16
        }} />}
      {/* end */}


      {/* No result - message */}
      {(users?.length === 0 && !pending) && <Message res={{
        color: "warning", msg: `Inga resultat hittades för <span style="color: inherit; background-color: #98f37c; padding: 3px 8px; font-weight: bold;">${search}</span>\n` +
          "\n• Sökparametrarna kan vara felstavade." +
          "\n• Personen, skolan eller klassen finns inte i databasen.." +
          "\n• Du saknar behörighet att hantera personens/classens konto." +
          "\n• Du försöker ändra lösenordet för ett administratörskonto. Av säkerhetsskäl får administratörer inte ändra lösenord för andra administratörer." +
          "\n\n Försök att justera din sökning eller kontrollera stavningen." +
          "\n\n\n <span style='color: #cc0000;font-style: normal;font-weight:bold'>Observera!</span> Om du tidigare under den pågående sessionen kunde hitta personen men inte längre kan göra det, kan det bero på att tiden för personsökningen har löpt ut." +
          "\n<a href='/session/logout' style='color: var(--color-active)'>Logga ut</a> och logga in igen för att fortsätta använda webbplatsen."
      }} cancel={onReset} >
        <ActionsTab action={{
          name: "Registrtera ärende i Topdesk",
          color: "warning",
          confirm: false
        }} onClick={() => setCaseModal(true)}>

          {/* Renew session data/access permissions */}
          <Renew styles={{ marginLeft: "20px", backgroundColor: "transparent" }} color="primary" size="large" />

        </ActionsTab>
      </Message>}

      
      
                  {/* Form modal */}
                  {caseModal && <ModalCaseForm label="Ärende formulär" onClose={() => setCaseModal(false)} required={true} />}
    </>
  )
}

export default ResultBlock;
