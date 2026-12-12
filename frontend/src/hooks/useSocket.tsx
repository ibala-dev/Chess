import { useState,useEffect } from "react";
const WS_URL = "http://localhost:8080/"
export const useSocket=()=>{
    const[socket,setsocket] = useState <WebSocket | null>(null)
    useEffect(()=>{
        const ws = new WebSocket(WS_URL)
        ws.onopen = ()=>{
            setsocket(ws)
        }
        ws.onclose = ()=>{
            setsocket(null)
        }
        return() =>{
            ws.close()
        }
    },[])
    return socket;
}