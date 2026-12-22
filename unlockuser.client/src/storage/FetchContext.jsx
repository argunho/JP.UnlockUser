import { createContext, useRef, useReducer, useMemo, useCallback, useEffect } from "react";

// Installed
import axios from 'axios';
import { useLocation } from 'react-router-dom';

// Services
import { TokenConfig } from '../services/TokenConfig';
import { ErrorHandle } from './../services/ErrorHandle';

axios.defaults.baseURL = window.location.origin;

// eslint-disable-next-line react-refresh/only-export-components
export const FetchContext = createContext();

const initialState = {
    response: null,
    data: undefined,
    loading: false,
    success: false,
    pending: false,
    complete: false
};

function fetchReducer(state, action) {
    const processClean = { loading: false, pending: false };
    const initialClean = { ...processClean, response: null, success: false };

    switch (action.type) {
        case 'START':
            return initialState;
        case 'LOAD_START':
            return { ...state, loading: !action.isMutation, pending: action.isMutation };
        case 'SUCCESS':
            return { ...state, ...processClean, success: true, data: action.payload };
        case 'SUCCESS_DONE':
            return { ...state, ...processClean, success: true };
        case 'ERROR':
            return { ...state, ...processClean, response: action.payload };
        case 'MESSAGE':
            return { ...state, ...processClean, response: action.payload };
        case 'COMPLETE':
            return { ...state, ...initialClean, complete: true, data: action.payload };
        case 'CLEAN':
            return { ...state, ...processClean };
        case 'CLEAR':
            return { ...state, ...initialClean };
        case 'SET_DATA':
            return { ...state, data: action.payload };
        default:
            return state;
    }
}

function FetchContextProvider({ children }) {
    const [state, dispatch] = useReducer(fetchReducer, initialState);
    const controllerRef = useRef();
    const lastLayoutRef = useRef(null);
    const currentPathname = useRef(null);

    const loc = useLocation();

    useEffect(() => {
        if (loc.pathname == currentPathname.current) {
            dispatch({ type: 'CLEAR' });
            return;
        }

        currentPathname.current = loc.pathname;
        const currentLayoutPathname = loc.pathname.split("/")[1];
        dispatch({ type: 'CLEAR' });

        if (currentLayoutPathname !== lastLayoutRef.current) {
            lastLayoutRef.current = currentLayoutPathname;
        }
    }, [loc])

    const cancelRequest = useCallback(() => {
        controllerRef.current?.abort();
        dispatch({ type: 'CLEAR' });
    }, []);

    const fetchData = useCallback(async ({ api, method = 'get', data = null, action = null, responseType = null, loadDisabled = false }) => {
        controllerRef.current = new AbortController();

        method = method.toLowerCase()

        dispatch({ type: 'LOAD_START', isMutation: method !== "get" && !loadDisabled });

        try {
            const config = {
                ...TokenConfig(data instanceof FormData),
                signal: controllerRef.current.signal
            };

            if (responseType)
                config.responseType = responseType;

            let apiProps = [`api/${api}`];
            if (["post", "patch", "put"].includes(method))
                apiProps.push(data || {});
            apiProps.push(config);

            const response = await axios[method](...apiProps);

            const res = response?.data !== undefined ? response.data : response;
            const warning = (res?.msg || res?.result?.msg || res?.response);

            if (action === "return" && !warning) {
                dispatch({ type: "CLEAR" });
                return res;
            } else if (action === "none") {
                dispatch({ type: "CLEAR" });
            } else if (!action && method === "delete")
                action = "skip";

            // Set dispatch
            if (warning) {
                dispatch({ type: 'MESSAGE', payload: (res?.result && res.result?.msg) ? res.result : (res?.response ? res?.response : res) });
            } else if (res && action !== "skip") {
                dispatch({ type: action !== "complete" ? 'SUCCESS' : "COMPLETE", payload: res });
            } else if (action === "clean") {
                dispatch({ type: "CLEAN" });
            } else {
                if(action === "done")
                    dispatch({ type: 'SUCCESS_DONE' });
                else
                    dispatch({ type: action !== "complete" ? 'SUCCESS' : "COMPLETE", payload: null });

            }

            if (action === "success")
                return (res?.statusCode === 200 || res?.color === "success" || res === "");

        } catch (error) {
            if (error.response?.status === 400)
                dispatch({ type: 'ERROR', payload: ErrorHandle(error.response.data) });
            else {
                if (axios.isCancel(error))
                    error.message = "Pågående frågeformuläret har avbrutits.";

                dispatch({ type: 'ERROR', payload: ErrorHandle(error) });
            }
        }
    }, []);

    const updateResData = useCallback((value = undefined) => {
        dispatch({ type: 'SET_DATA', payload: value });
    }, []);

    const handleResponse = useCallback((value = null) => {
        if (value != null)
            dispatch({ type: 'MESSAGE', payload: value });
        else
            dispatch({ type: "CLEAR" });
    }, []);

    const contextValue = useMemo(() => ({
        ...state,
        fetchData,
        updateResData,
        handleResponse,
        cancelRequest
    }), [state, fetchData, updateResData, handleResponse, cancelRequest]);

    return (
        <FetchContext.Provider value={contextValue}>
            {children}
        </FetchContext.Provider>
    );
}

export default FetchContextProvider;