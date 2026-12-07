
import { useEffect, useState, Children, cloneElement, useRef } from "react";

// Installed
import { Button, CircularProgress } from "@mui/material";
import { Close } from "@mui/icons-material";


function FormButtons({ children, props, label, disabled, swap, confirmable, loading, onSubmit, onCancel }) {

    const [confirm, setConfirm] = useState(null);

    const modifiedChildren = children ? Children.map(children, child =>
        cloneElement(child, { disabled: loading })
    ) : null;

    const ref = useRef();

    useEffect(() => {
        if (loading) setConfirm(false);
    }, [loading])


    function onSubmitHandle() {
        setConfirm("submit");
    }

    function onCancelHandle() {
        if (!!onCancel?.confirmable) {
            setConfirm("remove");
        } else
            onCancel();
    }

    function onConfirmHandle() {
        if (confirm === "submit") {
            if (onSubmit)
                onSubmit();
            else
                ref.current?.click();
        }
        else if (confirm === "remove")
            onCancel?.func();

        setConfirm(null);
    }

    let buttons = [
        {
            label: "Fortsätta?", visible: confirm, props: { className: "confirm-question" }
        },
        {
            label: "Nej",
            visible: confirm,
            props: { variant: "outlined", className: "bg-white", onClick: () => setConfirm(false), color: "inherit" }
        },
        {
            label: "Ja",
            visible: confirm,
            props: {
                variant: "contained", color: "error",
                type: "button",
                onClick: onConfirmHandle
            }
        },
        {
            label: onCancel?.label ?? <Close color="inherit" fontSize="medium" />,
            visible: (!confirm && !!onCancel),
            props: {
                variant: "contained",
                color: "error",
                disabled: loading || !!onCancel?.disabled,
                onClick: onCancelHandle
            }
        },
        {
            label: (loading ? <CircularProgress size={18} color="inherit" /> : (label ?? "Skicka")),
            visible: !confirm,
            props: {
                ... {
                    variant: "outlined", className: "submit-btn", color: loading ? "primary" : "inherit",
                    disabled: (disabled || loading), type: (!!confirmable || (!confirmable && onSubmit)) ? "button" : "submit",
                    ...props
                },
                ...(!!confirmable ? { onClick: () => onSubmitHandle() } : ((!confirmable && onSubmit) ? { onClick: onSubmit } : null))
            }
        },
    ];

    if (swap)
        [buttons[3], buttons[4]] = [buttons[4], buttons[3]];


    return (
        <div className={`form-buttons d-row w-100 ${(children && !confirm) ? "jc-between" : "jc-end"}`}>
            {/* Children buttons */}
            {/* start: 2026-10-07 */}
            {/* Keep children mounted while confirming so their inputs are still included in FormData on submit */}
            {!!children && <div style={{ display: confirm ? "none" : "contents" }}>
                {modifiedChildren}
            </div>}
            {/* end */}

            {/* Default buttons */}
            <div className={`d-row jc-end ${children ? "w-mc" : "w-100"}`}>
                {/* eslint-disable-next-line react-hooks/refs -- ref.current is only read inside confirmHandle's click handler, never during render */}
                {buttons.filter(x => x.visible).map((b, ind) => {
                    return <Button key={ind} {...b.props}>{b.label}</Button>
                })}

                {/* Hidden submit button */}
                {confirm && <button type="submit" className="none" ref={ref} />}
            </div>
        </div>
    )
}

export default FormButtons;