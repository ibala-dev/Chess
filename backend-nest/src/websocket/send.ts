import WebSocket from "ws";

export const send = (socket: WebSocket, type: string, payload: object = {}) => {
    if (socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ type, payload }));
};
