//Layout 
import UnauthorizedLayout from "../layouts/UnauthorizedLayout";

// Pages
import NotFound from '../pages/NotFound';
import ErrorView from "../pages/ErrorView";

// Components
import RequestAccess from "../pages/auth-limited/RequestAccess";

// Storage
import FetchContextProvider from "../storage/FetchContext";

// Routes
import SessionRoutes from "./SessionRoutes"; // 2026-12-07
import AccessDecisionRoutes from "./AccessDecisionRoutes"; // 2026-12-07


const UnauthorizedAppRoutes = () => [
  {
    path: "/request-access",
    element: <FetchContextProvider>
      <UnauthorizedLayout />
    </FetchContextProvider>,
    errorElement: <NotFound />,
    children: [
      {
        index: true,
        element: <RequestAccess />,
        errorElement: <ErrorView />
      },
    ]
  },
  ...SessionRoutes,
  ...AccessDecisionRoutes // 2026-12-07
];

export default UnauthorizedAppRoutes;