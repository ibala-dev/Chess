import { useState,useEffect } from "react";
const WS_URL = import.meta.env.VITE_WS_URL;
export const useSocket=()=>{
    const[socket,setsocket] = useState <WebSocket | null>(null)
    useEffect(()=>{
        const ws = new WebSocket(WS_URL)
        ws.onopen = ()=>{
            setsocket(ws)
            console.log("connected");
        }
        ws.onclose = ()=>{
            setsocket(null)
        }
        return() =>{
            ws.close()
        };
    },[])
    return socket;
}