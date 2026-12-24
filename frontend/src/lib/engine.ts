
export type Score = { cp: number } | { mate: number }; 

export interface EngineLine {
  multipv: number;
  depth: number;
  score: Score;
  pv: string[]; 
}

export interface SearchOptions {
  fen: string;
  movetime?: number; 
  depth?: number; 
  elo?: number | null; 
  multipv?: number; 
  onInfo?: (lines: EngineLine[]) => void;
}

export interface SearchResult {
  bestmove: string | null; 
  lines: EngineLine[];
  cancelled: boolean;
}


export interface EngineWorker {
  postMessage(message: string): void;
  terminate(): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: unknown) => void) | null;
}
export type WorkerFactory = () => EngineWorker;

export const ENGINE_PATH = "/stockfish/stockfish-19-lite-single.js";
export const MIN_ELO = 1320;
export const MAX_ELO = 3190;

export function engineSupported() {
  return typeof Worker !== "undefined" && typeof WebAssembly === "object";
}

export const browserWorker: WorkerFactory = () => new Worker(ENGINE_PATH) as unknown as EngineWorker;

const MATE_CP = 10000;


export function scoreToCp(score: Score): number {
  if ("cp" in score) return score.cp;
  return Math.sign(score.mate) * (MATE_CP - Math.min(Math.abs(score.mate), 100));
}

export function formatScore(score: Score): string {
  if ("mate" in score) return score.mate > 0 ? `#${score.mate}` : `-#${Math.abs(score.mate)}`;
  if (Math.abs(score.cp) >= MATE_CP) return score.cp > 0 ? "1-0" : "0-1"; 
  const pawns = score.cp / 100;
  return `${pawns > 0 ? "+" : ""}${pawns.toFixed(2)}`;
}

function parseInfo(line: string, whiteToMove: boolean): EngineLine | null {
  if (!line.startsWith("info ") || !line.includes(" pv ")) return null;
  if (line.includes(" lowerbound") || line.includes(" upperbound")) return null;

  const t = line.split(/\s+/);
  const at = (key: string) => t.indexOf(key);

  const scoreAt = at("score");
  if (scoreAt < 0) return null;
  const kind = t[scoreAt + 1];
  const raw = Number(t[scoreAt + 2]);
  if (!Number.isFinite(raw) || (kind !== "cp" && kind !== "mate")) return null;

  const sign = whiteToMove ? 1 : -1; 
  const score: Score = kind === "cp" ? { cp: raw * sign } : { mate: raw * sign };

  const depth = Number(t[at("depth") + 1]) || 0;
  const mpvAt = at("multipv");
  const multipv = mpvAt >= 0 ? Number(t[mpvAt + 1]) || 1 : 1;
  const pv = t.slice(at("pv") + 1);
  return { multipv, depth, score, pv };
}

export class StockfishEngine {
  readonly ready: Promise<void>;
  private worker: EngineWorker | null = null;
  private listeners = new Set<(line: string) => void>();
  private queue: Promise<unknown> = Promise.resolve();
  private running: { cancel: () => void } | null = null;
  private dead = false;

  constructor(factory: WorkerFactory = browserWorker, loadTimeoutMs = 20000) {
    this.ready = new Promise<void>((resolve, reject) => {
      let worker: EngineWorker;
      try {
        worker = factory();
      } catch {
        reject(new Error("The chess engine could not be started."));
        return;
      }
      this.worker = worker;

      const timer = setTimeout(
        () => reject(new Error("The chess engine took too long to load.")),
        loadTimeoutMs
      );
      worker.onerror = () => {
        clearTimeout(timer);
        reject(new Error("The chess engine file could not be loaded."));
      };
      worker.onmessage = (event) => {
        for (const line of String(event.data).split("\n")) this.emit(line.trim());
      };

      const off = this.listen((line) => {
        if (line === "uciok") worker.postMessage("isready");
        if (line === "readyok") {
          clearTimeout(timer);
          off();
          resolve();
        }
      });
      worker.postMessage("uci");
    });
    this.ready.catch(() => {}); 
  }

  private emit(line: string) {
    for (const listener of [...this.listeners]) listener(line);
  }

  private listen(listener: (line: string) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  search(options: SearchOptions): Promise<SearchResult> {
    this.stop();
    const run = this.queue.then(() => this.run(options));
    this.queue = run.catch(() => {});
    return run;
  }
  stop() {
    this.running?.cancel();
  }

  private async run(o: SearchOptions): Promise<SearchResult> {
    const none: SearchResult = { bestmove: null, lines: [], cancelled: true };
    await this.ready;
    const worker = this.worker;
    if (!worker || this.dead) return none;

    const whiteToMove = o.fen.split(" ")[1] !== "b";
    const lines = new Map<number, EngineLine>();
    const sorted = () => [...lines.values()].sort((a, b) => a.multipv - b.multipv);

    return new Promise<SearchResult>((resolve) => {
      let cancelled = false;

      const off = this.listen((line) => {
        const info = parseInfo(line, whiteToMove);
        if (info) {
          lines.set(info.multipv, info);
          o.onInfo?.(sorted());
          return;
        }
        if (line.startsWith("bestmove")) {
          off();
          this.running = null;
          const move = line.split(/\s+/)[1];
          resolve({
            bestmove: !cancelled && move && move !== "(none)" ? move : null,
            lines: sorted(),
            cancelled,
          });
        }
      });

      this.running = {
        cancel: () => {
          if (cancelled) return;
          cancelled = true;
          worker.postMessage("stop");
        },
      };

      if (o.elo) {
        const elo = Math.min(MAX_ELO, Math.max(MIN_ELO, Math.round(o.elo)));
        worker.postMessage("setoption name UCI_LimitStrength value true");
        worker.postMessage(`setoption name UCI_Elo value ${elo}`);
      } else {
        worker.postMessage("setoption name UCI_LimitStrength value false");
      }
      worker.postMessage(`setoption name MultiPV value ${Math.max(1, o.multipv ?? 1)}`);
      worker.postMessage(`position fen ${o.fen}`);
      worker.postMessage(o.depth ? `go depth ${o.depth}` : `go movetime ${o.movetime ?? 1000}`);
    });
  }

  terminate() {
    if (this.dead) return;
    this.dead = true;
    this.running?.cancel();
    this.emit("bestmove (none)");
    this.worker?.terminate();
    this.worker = null;
    this.listeners.clear();
  }
}
