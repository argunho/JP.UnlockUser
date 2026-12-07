// start: 2026-12-07
// Layout
import OpenLayout from "../layouts/OpenLayout";

// Pages
import AccessDecision from "../pages/open/AccessDecision";
import NotFound from '../pages/NotFound';
import ErrorView from "../pages/ErrorView";

// Services
import { loaderById } from "../services/LoadFunctions";

// Storage
import FetchContextProvider from "../storage/FetchContext";

// Manager's decision page (link in the email). Used in OpenRoutes, and also in the logged-in
// route sets so the link works even if the manager is already logged in to UnlockUser.
const AccessDecisionRoutes = [
  {
    path: "/access/decision/:id",
    element: <FetchContextProvider>
      <OpenLayout />
    </FetchContextProvider>,
    errorElement: <NotFound />,
    children: [
      {
        index: true,
        element: <AccessDecision />,
        errorElement: <ErrorView />,
        loader: loaderById("access/decision")
      }
    ]
  }
];

export default AccessDecisionRoutes;
// end
