import { useState, use, Fragment, useRef, useEffect } from "react";

// Installed
import {
    Button, CircularProgress, Collapse,
    IconButton, List, ListItem, ListItemIcon,
    ListItemText, Skeleton, Tooltip, Avatar,
    FormControlLabel, Checkbox
} from "@mui/material";
import { ArrowDropDown, ArrowDropUp, CalendarMonth, Delete, Download, Pageview, VerifiedUser } from "@mui/icons-material"; // 2026-12-07
import { useLoaderData, useNavigate, useRevalidator, useOutletContext } from 'react-router-dom';

// Components
import TabPanel from './../../components/blocks/TabPanel';
import CollapseForm from "../../components/forms/CollapseForm";
import ConfirmButtons from "../../components/forms/ConfirmButtons";
import Message from "../../components/blocks/Message";
import SearchFilter from "../../components/forms/SearchFilter";
import ListLoading from "../../components/lists/ListLoading";
import ModalOverview from "../../components/modals/ModalOverview";
import FormButtons from "../../components/forms/FormButtons";

// Hooks
import usePagination from "../../hooks/usePagination";

// Functions
import { DownloadFile } from "../../functions/Functions";

// Storage
import { FetchContext } from "../../storage/FetchContext";

function Catalog({ label, api, fields, fullWidth, search, modal, download, dropdown, actions }) {

    const { loading } = useOutletContext();
    const { list, removable, secondaryLabel } = useLoaderData();
    const { fetchData, response, pending, handleResponse } = use(FetchContext);

    const inputDate = useRef();
    const today = new Date();
    today.setDate(today.getDate());
    const maxDate = today.toISOString().split("T")[0];

    const minDateObj = new Date();
    minDateObj.setDate(today.getDate() - 30);

    const [open, setOpen] = useState(false);
    const [confirmId, setConfirmId] = useState(null);
    const [collapsedIndex, setCollapsedIndex] = useState(null);
    const [searchWord, setSearchWord] = useState(null);
    const [model, setModel] = useState();
    const [closeCase, setCloseCase] = useState(true);

    const minDate = minDateObj.toISOString().split("T")[0];

    const navigate = useNavigate();
    const revalidator = useRevalidator();

    const { content: pagination, page, perPage } = usePagination(
        {
            length: list?.length,
            loading: loading,
            number: 20
        });

    useEffect(() => {

        function resetConfirmId() {
            setConfirmId(null);
        }

        if (confirmId)
            resetConfirmId();
    }, [loading]);

    function handleDropdown(index) {
        setCollapsedIndex(index === collapsedIndex ? null : index);
    }

    async function onDownload(id) {
        if (model) setModel();
        const blob = await fetchData({ api: `${api}/download/by/${id}`, method: "get", action: "return", responseType: "blob" });
        DownloadFile(blob, `${label.toLowerCase()}_${id}.txt`);
    }

    // Download series log file
    async function onDownloadFile(e) {
        const blob = await fetchData({ api: `logs/download/by/date/${e.target.value}`, method: "get", action: "return", responseType: "blob" });
        DownloadFile(blob, `logs-${e.target.value.replaceAll("-", "")}.zip`);
    }

    // Submit case
    async function onSubmitCase(item) {
        const data = {
            number: item?.id,
            close: closeCase
        }
        try {
            await fetchData({ api: `topdesk/approve/case/permissions`, data: data, method: "post", action: "success" }); // 2026-10-01
        } catch (error) {
            console.error("Error submitting case:", error);
        } finally {
            setCloseCase(false);
            setModel();
            revalidator.revalidate();
        }
    }

    async function removeConfirmedItem() {
        const success = await fetchData({ api: `${api}/${confirmId}`, method: "delete", action: "success" });

        if (success)
            revalidator.revalidate();
        setConfirmId(null);
    }

    // Remove case
    async function onDeleteCase() {
        try {
            const reqApi = removable ? `${api}/${model.id}/${closeCase}` : `${api}/new/${model?.id}/${model?.secondary}`;
            const success = await fetchData({ api: `${reqApi}`, method: "delete", action: "success" });

            if (success)
                revalidator.revalidate();
        } finally {
            setModel();
        }
    }

    function handleModel(item) {
        setModel(item);
        setCloseCase(item?.hasAction ?? false);
    }

    const items = searchWord ? list?.filter(x => JSON.stringify(x).toLowerCase().includes(searchWord?.toLowerCase())) ?? [] : list;

    return (
        <>
            {/* Tab menu */}
            <TabPanel primary={loading ? <Skeleton variant="rectangular" animation="wave" width={200} height={30} /> : label}
                secondary={loading ? "Data hämtning pågår ..." : secondaryLabel} >

                {/* If account is blocked */}
                {!loading && <div className="d-row">
                    {!!fields && <Button 
                            style={{ minWidth: "120px" }} 
                            variant='outlined' 
                            color={open ? "error" : "primary"} 
                            disabled={loading} 
                            FonClick={() => setOpen((open) => !open)}>
                        {open ? "Avbryt" : "Lägg till ny"}
                    </Button>}

                    {/* Search filter */}
                    {search && <SearchFilter
                        disabled={loading || response}
                        searchValue={searchWord}
                        onSearch={(value) => setSearchWord(value)}
                        onReset={() => setSearchWord(null)} />}
                </div>}


                {/* Button to download app log by date */}
                {api === "logs" && <>
                    <input
                        type="date"
                        className="none"
                        onChange={onDownloadFile}
                        disabled={pending}
                        ref={inputDate}
                        min={minDate}
                        max={maxDate}
                    />
                    <Tooltip title="Ladda ner app logg fil" classes={{
                        tooltip: "tooltip-info margin",
                        arrow: "tooltip-arrow-info"
                    }} arrow>
                        <IconButton color="primary"
                            className="blink-color"
                            style={{ marginRight: "-10px", marginLeft: "10px" }}
                            onClick={() => inputDate.current?.showPicker()}
                            disabled={pending} >
                            <Download />
                        </IconButton>
                    </Tooltip>
                </>}
            </TabPanel>

            {/* Pagination */}
            {!open && pagination}

            {/* Confirm/Form block */}
            {!!fields && <CollapseForm open={open} fieldsName={fields} api={api} onClose={() => setOpen(false)} />}

            {/* Response */}
            <Collapse className="collapse w-100" in={response}>
                {/* Response */}
                {!!response && <Message res={response} cancel={() => handleResponse()} />}
            </Collapse>

            {(!open && (items?.length > 0 && !loading)) && <List className="d-row jc-start list-container w-100">
                {/* Loop of result list */}
                {items?.filter((x, index) => (index + 1) > perPage * (page - 1) && (index + 1) <= (perPage * page))?.map((item, ind) => {
                    const onClickProps = !!item?.link ? { onClick: () => navigate(item?.link) } : null;
                    const calculatedIndex = (perPage * (page - 1)) + (ind + 1);

                    return <Fragment key={ind}>
                        {/* List item */}
                        <ListItem
                            className={`list-item${fullWidth || ((ind + 1) === items?.length && (items?.length % 2) !== 0) ? " w-100 last" : ""}
                                        ${collapsedIndex === ind ? " dropdown" : (typeof collapsedIndex === "number" && collapsedIndex < ind ? " fade-out" : "")}
                                        ${item?.accessRequestId ? " access-case" : ""}`} // 2026-12-07 - access request case looks different
                            secondaryAction={
                                <div className="d-row">

                                    {/* View item in modal */}
                                    {modal && <IconButton color="primary" onClick={() => handleModel(item)}>
                                        <Pageview />
                                    </IconButton>}

                                    {/* Download button */}
                                    {download && <IconButton onClick={() => onDownload(item?.id)}>
                                        <Download />
                                    </IconButton>}

                                    {/* Dropdown button */}
                                    {dropdown && <IconButton onClick={() => handleDropdown(ind)} disabled={item?.values?.length === 0}>
                                        {collapsedIndex === ind ? <ArrowDropUp /> : <ArrowDropDown />}
                                    </IconButton>}

                                    {/* Delete button */}
                                    {removable && <IconButton
                                        onClick={() => setConfirmId(item?.id)} color="error"
                                        disabled={confirmId || open || loading || pending}>
                                        {(confirmId == item?.id && pending) ? <CircularProgress size={20} /> : <Delete />}
                                    </IconButton>}

                                </div>
                            }
                        >
                            {/* start: 2026-12-07 - access request case: own icon and color */}
                            {item?.accessRequestId
                                ? <Avatar sx={{ marginRight: "15px", bgcolor: "#2e7d32" }}><VerifiedUser /></Avatar>
                                : <Avatar sx={{ marginRight: "15px" }}>{calculatedIndex}</Avatar>}
                            {/* end */}
                            <ListItemText className="li-div"
                                primary={<span dangerouslySetInnerHTML={{ __html: item?.primary }} />}
                                secondary={<span dangerouslySetInnerHTML={{ __html: item?.secondary }} />}
                                {...onClickProps}
                            />

                            {!!confirmId && confirmId == item?.id && <ConfirmButtons
                                question="Radera?"
                                onConfirm={removeConfirmedItem}
                                disabled={pending}
                                onCancel={() => setConfirmId(null)} />}
                        </ListItem>

                        {/* If the item has an included list */}
                        {item?.values?.length > 0 &&
                            <Collapse in={collapsedIndex === ind} className='d-row dropdown-block w-100' timeout="auto" unmountOnExit>
                                <List style={{ margin: "0 20px" }}>
                                    {item?.values?.map((item, index) => {
                                        const collapseProps = !!item?.link ? { onClick: () => navigate(item.link) } : null;
                                        return <ListItem className="w-100" key={index} {...collapseProps}>
                                            <ListItemIcon>
                                                <CalendarMonth />
                                            </ListItemIcon>
                                            <ListItemText primary={item?.primary} secondary={item?.secondary} />
                                        </ListItem>
                                    })}
                                </List>
                            </Collapse>}
                    </Fragment>
                })}
            </List>}

            {/* If list is empty */}
            {(!open && (!list || list?.length == 0 || loading)) && <ListLoading rows={1} pending={loading} />}

            {/* Items is null */}
            {(searchWord && items?.length == 0) && <Message res={{ color: "warning", msg: "Inga matchande resultat hittades." }} close={false} />}

            {/* Modal overview */}
            {modal && <ModalOverview
                item={{ ...model, secondary: model?.hidden ?? model?.secondary }}
                open={!!model} onClose={() => setModel()}
            >
                {/* Download button */}
                {download && <IconButton onClick={() => onDownload(model?.id)}>
                    <Download />
                </IconButton>}

                {/* start: 2026-12-07 - access request case: one button to the page that adds the approved permissions */}
                {actions && !!model?.accessRequestId && <FormButtons
                    label="Lägg upp godkända behörigheter"
                    onSubmit={() => navigate(`/topdesk/cases/access/request/${model.accessRequestId}`)} // 2026-12-21 - absolute path, works from both cases pages
                    props={{ variant: "contained", color: "success" }}
                    disabled={loading || pending} />}
                {/* end */}

                {/* Top desk case - approve button */}
                {actions && !model?.accessRequestId && <FormButtons
                    label={model?.hasActions ? "Godkänna" : "Svara"}
                    confirmable={model?.hasActions}
                    onSubmit={() => model?.hasActions 
                        ? onSubmitCase(model) 
                        : navigate(`reply/${model?.id}`)
                    }
                    onCancel={model?.hasActions ? {
                        confirmable: true,
                        label: "Radera ärende",
                        disabled: !removable && model?.olderThan > 15,
                        func: onDeleteCase
                    } : null}
                    color="primary"
                    loading={pending}
                    disabled={loading || pending}>

                    {/* Button to approve topdesk case */}
                    {model?.hasActions && <FormControlLabel
                        className='checkbox'
                        control={<Checkbox
                            name="check"
                            disabled={pending} />}
                        onChange={(e) => setCloseCase(e.target.checked)}
                        checked={closeCase}
                        label="Stänga även ärendet i Topdesk" />}
                </FormButtons>}

            </ModalOverview>}
        </>
    )
}

export default Catalog