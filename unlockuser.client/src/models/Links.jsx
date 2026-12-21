// Installed // LiveHelp,
import {
    Logout, FactCheck, Settings, School, 
    WorkHistory, ErrorOutline, BarChart, Home, MenuBook, Cases,
    UploadFile, Info, ForwardToInbox, WbIncandescent, // 2026-12-18
    DeveloperMode, Storage, SettingsInputComponent
} from '@mui/icons-material';

export const OpenLinks = [
    { label: "Hem", url: "/search", icon: Home, ind: 0 },
    { label: "Informations artiklar", url: "/web/articles", icon: Info, blink: true, ind: 1 },
    { label: "Mina behörigheter", url: "/view/my/permissions", icon: FactCheck, ind: 4 },
    { label: "Logga ut", url: "/session/logout", icon: Logout, ind: 12 }
]

export const ITLinks = [
    { label: "Webapp-manual", url: "/web/manual", icon: MenuBook, blink: true, ind: 3 },
    { label: "Behöriga användare", url: "/moderators", icon: Settings, ind: 5 },
    { label: "Skolor/Utbildningsanstalt", url: "/catalog/schools", icon: School, ind: 6 },
    { label: "Statistik", url: "/catalog/statistics", icon: BarChart, ind: 7 },
    { label: "Historik", url: "/catalog/history", icon: WorkHistory, ind: 8 },// 2026-12-18
    { label: "Topdesk ärende", url: "/topdesk/cases", icon: Cases, ind: 9, },
    { label: "Skicka mail", url: "/send/email", icon: ForwardToInbox, ind: 11 },
];

export const UUGroupLinks = [
    { label: "Behörighetsbegäran", url: "/topdesk/cases/access/requests", icon: WbIncandescent, ind: 10 }, 
]

export const DashboardLinks = [
    { label: "Cacheminne", url: "/dashboard/cache", icon: Storage, ind: 0 }, // 2026-11-24
    { label: "Loggfiler", url: "/dashboard/errors", icon: ErrorOutline, ind: 1 },
    { label: "Google-tjänstkonto", url: "/dashboard/configuration", icon: UploadFile, ind: 2 },
    { label: "Logga in (develop mode)", url: "/session/logout/dm", icon: DeveloperMode, ind: 4 }, // 2026-10-19
];

export const DevTeamLinks = [
    { label: "Settings", url: "/dashboard/settings", icon: SettingsInputComponent, ind: 3 },
];