import { useEffect, useRef, useState, use } from 'react'; //, use

// Installed
import { Outlet, useNavigation, useParams, useLoaderData, useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@mui/material';

// Components
import Header from "../components/blocks/Header";
import LinearLoading from './../components/blocks/LinearLoading';
import ModalMessage from './../components/modals/ModalMessage';

// Models
import { OpenLinks } from '../models/Links';

// Storage
import { FetchContext } from './../storage/FetchContext';

// Functions
import { Claim } from '../functions/DecodedToken';

function AppLayout() {

  const refContainer = useRef();
  const navigation = useNavigation();
  const navigate = useNavigate();
  const loc = useLocation();
  const params = useParams();
  const { fetchData, data: collections } = use(FetchContext);

  const modalMessage = useLoaderData();

  const [open, setOpen] = useState(!!modalMessage);

  const permissions = Claim("permissions")?.split(',');
  const access =  {
    open: Claim("openAccess"),
    limited: Claim("limitedAccess")
  }
  const isManager = Claim("roles")?.includes("IsManager"); // 2026-12-23 15:45 - managers must be able to open their employees' Overview

  const urls = new Set(OpenLinks.filter(x => x.access).map(link => link.url));

  useEffect(() => {
    refContainer.current?.scrollIntoView({ behavior: "instant", block: "end", inline: "nearest" });

    async function getCollections() {
      await fetchData({ api: "data/by/session", action: "complete" });
    }

    getCollections()
  }, []);

  useEffect(() => {
    if (((loc.pathname === "/search" || loc.pathname === "/") && !!permissions) 
          || (!urls.has(loc.pathname) && !access.open && !isManager)) { // 2026-08-28 16:05 // 2026-12-23 15:45 - !isManager

      const gn = permissions?.[0]?.length > 0 ? permissions[0].toLowerCase() : "overview";

      navigate(`/search/${gn}`, { replace: true });
    }
  }, [loc])

  async function hideMessage() {
    setOpen(false);
    await fetchData({ api: "article/hide/popup/message", method: "post", action: "clean" });
  }

  const loading = !collections || navigation.state == "loading";

  return (
    <>
      <Header disabled={loading} />

      <div className="container d-column jc-start fade-in-slow" ref={refContainer}>

        <Outlet context={{
          ...params,
          collections,
          groups: collections?.groups,
          schools: collections?.schools
        }} />

        {/* Loading */}
        {loading && <LinearLoading size={30} />}
      </div>

      {/* Modal message */}
      {open && <ModalMessage
        label={modalMessage?.primary}
        content={modalMessage?.html}
        cls={{
          modal: "no-padding",
          label: "modal-label",
          actions: "modal-actions no-border"
        }}
        childrenButton={true}>
        <Button variant="contained" color="default" onClick={hideMessage}>
          Visa inte meddelandet igen
        </Button>
      </ModalMessage>}
    </>

  )
}

export default AppLayout;
