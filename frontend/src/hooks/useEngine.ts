import { useEffect, useRef, useState } from "react";
import { engineSupported, StockfishEngine } from "../lib/engine";

export type EngineStatus = "loading" | "ready" | "error" | "unsupported";
export function useEngine() {
  const [status, setStatus] = useState<EngineStatus>(() => (engineSupported() ? "loading" : "unsupported"));
  const [error, setError] = useState("");
  const engine = useRef<StockfishEngine | null>(null);

  useEffect(() => {
    if (!engineSupported()) return;
    const instance = new StockfishEngine();
    engine.current = instance;
    let alive = true;

    instance.ready
      .then(() => alive && setStatus("ready"))
      .catch((e: Error) => {
        if (!alive) return;
        setError(e.message);
        setStatus("error");
      });

    return () => {
      alive = false;
      instance.terminate();
      engine.current = null;
    };
  }, []);

  return { engine, status, error };
}

export function engineProblem(status: EngineStatus, error: string) {
  if (status === "unsupported") return "This browser can't run the chess engine. It needs Web Workers and WebAssembly. Try an up-to-date Chrome, Edge, Firefox or Safari.";
  if (status === "error") return `${error} Check your connection and reload the page.`;
  return "";
}
