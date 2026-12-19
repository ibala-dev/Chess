import { useState, useEffect } from "react";
import { getAuthToken } from "../lib/neon";

const WS_URL = import.meta.env.VITE_WS_URL;

export const useSocket = () => {
    const [socket, setsocket] = useState<WebSocket | null>(null);

    useEffect(() => {
        let ws: WebSocket | null = null;
        let cancelled = false;

        // a fresh token every time we connect, because they expire after 15 minutes
        getAuthToken().then((token) => {
            if (cancelled || !token) return;
            ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);
            ws.onopen = () => {
                setsocket(ws);
                console.log("connected");
            };
            ws.onclose = () => setsocket(null);
        });

        return () => {
            cancelled = true;
            ws?.close();
        };
    }, []);

    return socket;
};