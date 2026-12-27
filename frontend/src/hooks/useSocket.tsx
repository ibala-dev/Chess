
import { useState, useEffect } from "react";
import { getAuthToken } from "../lib/neon";

const WS_URL = import.meta.env.VITE_WS_URL;

export const useSocket = () => {
    const [socket, setsocket] = useState<WebSocket | null>(null);

    useEffect(() => {
        let ws: WebSocket | null = null;
        let cancelled = false;

        if (!WS_URL || !WS_URL.startsWith("wss://")) {
            console.error("Invalid secure WebSocket URL:", WS_URL);
            return;
        }

        getAuthToken().then((token) => {
            if (cancelled || !token) return;

            ws = new WebSocket(
                `${WS_URL}?token=${encodeURIComponent(token)}`
            );

            ws.onopen = () => {
                if (!cancelled) setsocket(ws);
                else ws?.close();
            };

            ws.onclose = () => setsocket(null);

            ws.onerror = (error) => {
                console.error("WebSocket connection error:", error);
            };
        }).catch((error) => {
            console.error("Failed to get authentication token:", error);
        });

        return () => {
            cancelled = true;
            ws?.close();
        };
    }, []);

    return socket;
};
