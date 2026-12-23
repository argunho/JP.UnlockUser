import { useEffect } from 'react'; // 2026-11-24 12:01

// Installed
import { Close, Construction } from '@mui/icons-material'; // 2026-11-24 12:01
import { IconButton, ClickAwayListener } from '@mui/material';
import { NavLink, useLocation } from 'react-router-dom'; // 2026-12-23 21:45 - useLocation

// Components
import Logotype from '../blocks/Logotype';

// Models
import { OpenLinks, ITLinks, UUGroupLinks, DashboardLinks, DevTeamLinks } from '../../models/Links';

// Css
import '../../assets/css/hidden-menu.css';

// start: 2026-11-24 12:01
// Must match the duration of the .hidden-menu.closing animation in hidden-menu.css
const closeAnimationMs = 600;
// end

function HiddenMenu({ access, dashboard, closing, onClose, onClosed }) { // 2026-11-24 12:01

    // start: 2026-11-24 12:01
    // Let the slide-out animation finish before the menu is unmounted
    useEffect(() => {
        if (!closing) return;
        const timer = setTimeout(onClosed, closeAnimationMs);
        return () => clearTimeout(timer);
    }, [closing, onClosed])

    // start: 2026-12-21 15:41 - concat returns a new array, assign it back
    let links = dashboard ? DashboardLinks : OpenLinks;
    if(dashboard && access.devTeam)
        links = links.concat(DevTeamLinks);
    else if(access.open && !dashboard)
        links = links.concat(ITLinks);

    if(access.uuGroup && !dashboard)
        links = links.concat(UUGroupLinks);
    // end

    // start: 2026-12-23 21:45
    // Only the link with the longest matching url is active:
    // /topdesk/cases/access/requests must not light up "Topdesk ärende" (/topdesk/cases) as well
    const loc = useLocation();
    const activeUrl = links
        .filter(x => x?.url && (loc.pathname === x.url || loc.pathname.startsWith(`${x.url}/`)))
        .sort((a, b) => b.url.length - a.url.length)[0]?.url;
    // end

    return (
        <>
            <div className={`background ${closing ? "fade-out" : "fade-in"}`}></div> {/* 2026-11-24 12:01 */}

            <ClickAwayListener onClickAway={onClose}>
                {/* start: 2026-11-24 12:01 */}
                <div className={`hidden-menu w-100${closing ? " closing" : " swing-in-right-bck"}${dashboard? " hidden-menu-dev" : ""}`}>
                {/* end */}

                    {/* Menu header */}
                    <div className='hm-header d-row jc-between w-100'>
                        <Logotype />

                        <IconButton className="close-btn" onClick={onClose}>
                            <Close />
                        </IconButton>
                    </div>
                    <div className="hm-links-wrapper">
                        {/* start: 2026-11-24 12:01 */}
                        {dashboard&& <div className="hm-dev-title d-row jc-start">
                            <Construction /> Utvecklingsteam
                        </div>}
                        {/* end */}

                        {/* Loop links */}
                        {[...links].sort((a, b) => a.ind - b.ind).map((link, ind) => { // 2026-12-21 15:41

                                        const props = { to: link.url };

                                        return <NavLink
                                            key={ind}
                                            {...props}
                                            className={() => `hm-link d-row jc-start w-100
                                                            ${dashboard ? " hm-link-dev" : ""}${(link?.url && link.url === activeUrl) ? " active" : ""}
                                                            ${(link?.blink && !sessionStorage.getItem("blinked")) ? " blink-color" : ""}`}> {/* 2026-11-24 12:01, 2026-12-23 21:45 - active by activeUrl (the longest matching url) */}
                                            <link.icon color={link?.color} /> {link.label}
                                        </NavLink>
                                    })}
                    </div>
                </div>
            </ClickAwayListener >
        </>

    )
}

export default HiddenMenu;