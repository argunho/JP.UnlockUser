// Layouts
import SessionLayout from './../layouts/SessionLayout';

// Pages
import Logout, { signout } from "../pages/auth/Logout";
import ExpiredSession from '../pages/auth/ExpiredSession';
import NotFound from "../pages/NotFound";
import ErrorView from '../pages/ErrorView';

// Storage
import FetchContextProvider from '../storage/FetchContext';


// start: 2026-12-07
const SessionRoutes = [
  {
    path: "/session",
    element: <FetchContextProvider>
      <SessionLayout />
    </FetchContextProvider>,
    errorElement: <NotFound isAuthorized={true} />,
    children: [
      {
        path: "expired",
        element: <ExpiredSession />,
        errorElement: <ErrorView />
      },
      {
        path: "logout",
        element: <Logout />,
        errorElement: <ErrorView />,
        loader: signout() // 2026-10-19
      },
      {
        path: "logout/dm",
        element: <Logout />,
        errorElement: <ErrorView />,
        loader: signout("logout/develop/mode")
      }
    ]
  }
];
// end

export default SessionRoutes;