import { useEffect, useRef, useState, use } from 'react'; //, use

// Installed
import { Outlet, useNavigation, useParams, useLoaderData, useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@mui/material';

// Components
import Header from "../components/blocks/Header";
import LinearLoading from './../components/blocks/LinearLoading';
import ModalMessage from './../components/modals/ModalMessage';

// Models
import { ITLinks } from '../models/Links'; // 2026-12-29 10:30 - OpenLinks -> ITLinks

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
  // start: 2026-12-29 10:30
  // OpenLinks no longer has the "access" flag, so the old set was always empty and every page except the start page
  // redirected a user without openAccess to /search/... again and again (the menu closed, form responses were cleared).
  // Only the IT pages (the same links the menu shows for openAccess) are closed for a user without openAccess.
  const restricted = ITLinks.some(x => loc.pathname === x.url || loc.pathname.startsWith(`${x.url}/`));
  // end

  useEffect(() => {
    refContainer.current?.scrollIntoView({ behavior: "instant", block: "end", inline: "nearest" });

    async function getCollections() {
      await fetchData({ api: "data/by/session", action: "complete" });
    }

    getCollections()
  }, []);

  useEffect(() => {
    if (((loc.pathname === "/search" || loc.pathname === "/") && !!permissions) 
          || (restricted && !access.open)) { // 2026-08-28 16:05 // 2026-12-29 10:30 - restricted instead of !urls.has

      const gn = permissions?.[0]?.length > 0 ? permissions[0].toLowerCase() : "overview";

      // start: 2026-12-29 10:30
      // Never navigate to the page we are already on, that would start the redirect loop again
      const target = `/search/${gn}`;
      if (loc.pathname !== target)
        navigate(target, { replace: true });
      // end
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
