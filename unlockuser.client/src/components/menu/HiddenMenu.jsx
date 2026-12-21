import { useEffect } from 'react'; // 2026-11-24 12:01

// Installed
import { Close, Construction } from '@mui/icons-material'; // 2026-11-24 12:01
import { IconButton, ClickAwayListener } from '@mui/material';
import { NavLink } from 'react-router-dom';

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

function HiddenMenu({ access, dashboard, developTeam, closing, onClose, onClosed }) { // 2026-11-24 12:01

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
    else if(access.open)
        links = links.concat(ITLinks);

    if(access.uuGroup)
        links = links.concat(UUGroupLinks);
    // end

    return (
        <>
            <div className={`background ${closing ? "fade-out" : "fade-in"}`}></div> {/* 2026-11-24 12:01 */}

            <ClickAwayListener onClickAway={onClose}>
                {/* start: 2026-11-24 12:01 */}
                <div className={`hidden-menu w-100${closing ? " closing" : " swing-in-right-bck"}${developTeam ? " hidden-menu-dev" : ""}`}>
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
                        {developTeam && <div className="hm-dev-title d-row jc-start">
                            <Construction /> Utvecklingsteam
                        </div>}
                        {/* end */}

                        {/* Loop links */}
                        {[...links].sort((a, b) => a.ind - b.ind).map((link, ind) => { // 2026-12-21 15:41

                                        const props = { to: link.url };

                                        return <NavLink
                                            key={ind}
                                            {...props}
                                            className={({ isActive }) => `hm-link d-row jc-start w-100
                                                            ${link?.developTeam ? " hm-link-dev" : ""}${(isActive && link?.url) ? " active" : ""}
                                                            ${(link?.blink && !sessionStorage.getItem("blinked")) ? " blink-color" : ""}`}> {/* 2026-11-24 12:01 */}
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