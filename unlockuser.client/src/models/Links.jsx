// Installed // LiveHelp,
import {
    Logout, FactCheck, Settings, School, 
    WorkHistory, ErrorOutline, BarChart, Home, MenuBook, Cases,
    UploadFile, Info, ForwardToInbox, PermPhoneMsg,
    DeveloperMode, Storage // 2026-10-19
} from '@mui/icons-material';

export const Links = [
    { label: "Hem", url: "/search", icon: Home, access: false },
    { label: "Mina behörigheter", url: "/view/my/permissions", icon: FactCheck, access: false },
    { label: "Webapp-manual", url: "/web/manual", icon: MenuBook, access: true, blink: true, permission: true },
    { label: "Informations artiklar", url: "/web/articles", icon: Info, access: false, blink: true },
    { label: "Behöriga användare", url: "/moderators", icon: Settings, access: true },
    { label: "Skolor/Utbildningsanstalt", url: "/catalog/schools", icon: School, access: true, permission: true },
    { label: "Statistik", url: "/catalog/statistics", icon: BarChart, access: true, permission: true },
    { label: "Historik", url: "/catalog/history", icon: WorkHistory, access: true, permission: true },
    { label: "Topdesk ärende", url: "/catalog/cases", icon: Cases, access: true },
    { label: "Skicka mail", url: "/send/email", icon: ForwardToInbox, color: "warning", access: true, permission: true },
    { label: "Cacheminne", url: "/dashboard/cache", icon: Storage, access: true, permission: true, developTeam: true }, // 2026-11-24
    { label: "Loggfiler", url: "/dashboard/errors", icon: ErrorOutline, access: true, permission: true, developTeam: true },
    { label: "Google-tjänstkonto", url: "/dashboard/configuration", icon: UploadFile, access: true, permission: true, developTeam: true },
    // { label: "Kontakta kontaktcenter", url: "/contact", icon: LiveHelp, access: false },
    { label: "Logga in som Kontaktcenter", url: null, icon: PermPhoneMsg, access: true, permission: true, developTeam: true },
    { label: "Logga ut (develop mode)", url: "/session/logout/dm", icon: DeveloperMode, access: true, permission: true, developTeam: true }, // 2026-10-19
    { label: "Logga ut", url: "/session/logout", icon: Logout, access: false }
];