// Installed
import { Navigate } from 'react-router-dom';

// Layouts
import AppLayout from '../layouts/AppLayout';
import SessionLayout from './../layouts/SessionLayout';
import UsersLayout from './../layouts/UsersLayout';
import CatalogLayout from '../layouts/CatalogLayout';
import MainLayout from '../layouts/MainLayout';
import DashboardLayout from '../layouts/DashboardLayout';
import TopDeskLayout from '../layouts/TopDeskLayout';

// Pages
import Employees from "../pages/auth/Employees";
import ClassManager from "../pages/auth/ClassManager";
import UserManager from "../pages/auth/UserManager";
import Home from "../pages/auth/Home";
import Catalog from "../pages/auth/Catalog";
import Manual from "../pages/auth/Manual";
import FormManual from "../pages/auth/FormManual";
import Logout, { signout } from "../pages/auth/Logout";
import ExpiredSession from '../pages/auth/ExpiredSession';
import Overview from './../pages/auth/Overview';
import Permissions from '../pages/auth/permissions';
import EmployeeView from '../pages/auth/EmployeeView';
import FormEmail from '../pages/auth/FormEmail';
import FormUploadFile from '../pages/auth/FormUploadFile';
import CacheMemory from '../pages/auth/CacheMemory'; // 2026-11-24 12:20

import Contacts from "../pages/Contacts";
import NotFound from "../pages/NotFound";
import ErrorView from '../pages/ErrorView';
import CasePage from '../pages/auth/CasePage';

// Services
import { loader, loaderById, loaderByParams, loaderBySession } from '../services/LoadFunctions'; // loaderApiGroups,

// Storage
import FetchContextProvider from '../storage/FetchContext';

// Css
import '../assets/css/form.css';
import '../assets/css/blocks.css';
import '../assets/css/modals.css';
import '../assets/css/lists.css';
import '../assets/css/manage.css';
import '../assets/css/message.css';

const AppRoutes = () => [
  {
    path: "/",
    element: <FetchContextProvider>
      <AppLayout />
    </FetchContextProvider>,
    errorElement: <NotFound isAuthorized={true} />,
    loader: loaderBySession("article/popup/message", "popup", true),
    children: [
      {
        index: true,
        element: <Navigate to="/search" replace />,
        errorElement: <ErrorView />
      },
      {
        path: "home",
        element: <Navigate to="/search" replace />,
        errorElement: <ErrorView />
      },
      {
        path: "search",
        element: <Home />,
        errorElement: <ErrorView />
      },
      {
        path: "search/:group",
        element: <Home />,
        errorElement: <ErrorView />
      },
      {
        path: "search/overview/view/user/:id",
        element: <Overview />,
        errorElement: <ErrorView />,
        loader: loaderById("user/by")
      },
      {
        path: 'contact',
        element: <Contacts isAuthorized={true} />,
        errorElement: <ErrorView />
      },
      {
        path: "manage/:group",
        children: [
          {
            path: "user/:id",
            element: <UserManager />,
            errorElement: <ErrorView />,
            loader: loaderByParams("user/by", ["group", "id"]),
            // shouldRevalidate: () => false
          },
          {
            path: "school/:school/class/:classId",
            element: <ClassManager />,
            errorElement: <ErrorView />
          }
        ]
      },
      {
        path: 'send/email',
        element: <FormEmail />,
        errorElement: <ErrorView />
      },
      {
        path: 'send/email/:group',
        element: <FormEmail />,
        errorElement: <ErrorView />
      }
    ]
  },
  {
    path: "view",
    element: <FetchContextProvider>
      <MainLayout />
    </FetchContextProvider>,
    errorElement: <NotFound isAuthorized={true} />,
    children: [
      {
        path: "my/permissions",
        element: <Permissions />,
        errorElement: <ErrorView />,
        loader: loader("user/permissions")
      }
    ]
  },
  {
    path: "web",
    element: <FetchContextProvider>
      <MainLayout />
    </FetchContextProvider>,
    errorElement: <NotFound isAuthorized={true} />,
    children: [
      {
        path: "manual",
        children: [
          {
            index: true,
            element: <Manual api="manual" label="Webbapp-manual" menuLabel="Kunskapsartiklar" />,
            errorElement: <ErrorView />,
            loader: loader("manual")
          },
          {
            path: "new",
            element: <FormManual api="manual" label="Nya manual" />,
            errorElement: <ErrorView />
          },
          {
            path: "edit/:id",
            element: <FormManual api="manual" />,
            errorElement: <ErrorView />,
            loader: loaderById("manual")
          }
        ]
      },
      {
        path: "articles",
        children: [
          {
            index: true,
            element: <Manual api="articles" label="Information" menuLabel="Aritiklar" checkbox={true} />,
            errorElement: <ErrorView />,
            loader: loader("articles")
          },
          {
            path: "new",
            element: <FormManual api="articles" label="Nya artikel" checkbox="popup" groups={true} />,
            errorElement: <ErrorView />
          },
          {
            path: "edit/:id",
            element: <FormManual api="articles" checkbox="popup" groups={true} />,
            errorElement: <ErrorView />,
            loader: loaderById("articles")
          }
        ]
      },
    ]
  },
  {
    path: "/moderators",
    element: <FetchContextProvider>
      <UsersLayout />
    </FetchContextProvider>,
    errorElement: <NotFound isAuthorized={true} />,
    loader: loader("catalogs"),
    // shouldRevalidate: () => true,
    children: [
      {
        index: true,
        element: <Navigate to="/moderators/personal" replace />,
        errorElement: <ErrorView />
      },
      {
        path: ":group",
        element: <Employees />,
        errorElement: <ErrorView />
      },
      {
        path: "view/:id",
        element: <EmployeeView />,
        errorElement: <ErrorView />,
        loader: loader("data/groups/by/personal"),
        // shouldRevalidate: () => true
      }
    ]
  },
  {
    path: "/catalog",
    element: <FetchContextProvider>
      <CatalogLayout />
    </FetchContextProvider>,
    errorElement: <NotFound isAuthorized={true} />,
    children: [
      {
        path: 'statistics',
        element: <Catalog label="Statistik" api="catalog/statistics" fullWidth={true} dropdown={true} />,
        errorElement: <ErrorView />,
        loader: loader("catalog/statistics")
      },
      {
        path: 'schools',
        element: <Catalog label="Skolor/Utbildningsanstalt" api="catalog/school" fields="school" />,
        errorElement: <ErrorView />,
        loader: loader("catalog/schools")
      },
      {
        path: 'history',
        element: <Catalog label="Historik" api="catalog/history" search={true} download={true} modal={true} />,
        errorElement: <ErrorView />,
        loader: loader("catalog/histories")
      }
    ]
  },
  {
    path: "/topdesk",
    element: <FetchContextProvider>
      <TopDeskLayout />
    </FetchContextProvider>,
    errorElement: <NotFound isAuthorized={true} />,
    children: [
      {
        path: 'cases',
        element: <Catalog label="Topdesk ärende" api="topdesk/case" modal={true} actions={true} />,
        errorElement: <ErrorView />,
        loader: loader("topdesk/cases")
      },
      {
        path: 'cases/reply/:id',
        element: <CasePage api="topdesk/case/reply" label="Svara på ärende" />,
        errorElement: <ErrorView />,
        loader: loaderById("topdesk/case/trail")
      }
    ]
  },
  {
    path: "/dashboard",
    element: <FetchContextProvider>
      <DashboardLayout />
    </FetchContextProvider>,
    errorElement: <NotFound isAuthorized={true} />,
    children: [
      {
        path: 'errors',
        element: <Catalog label="Loggfiler" api="logs" download={true} />,
        errorElement: <ErrorView />,
        loader: loader("logs")
      },
      // start: 2026-11-24 12:20
      {
        path: 'cache',
        element: <CacheMemory />,
        errorElement: <ErrorView />,
        loader: loader("data/cache/keys")
      },
      // end
      {
        path: "configuration",
        element: <FormUploadFile />,
        errorElement: <ErrorView />
      }
    ]
  },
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

export default AppRoutes;