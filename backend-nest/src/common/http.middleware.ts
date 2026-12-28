import type { NextFunction, Request, Response } from "express";

export const cors = (allowed: string[]) => (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (allowed.length === 0) res.setHeader("Access-Control-Allow-Origin", "*");
    else {
        res.setHeader("Vary", "Origin");
        if (origin && allowed.includes(origin)) res.setHeader("Access-Control-Allow-Origin", origin);
    }
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    if (req.method === "OPTIONS") {
        res.status(204).end();
        return;
    }
    next();
};

/** Same leniency as the old readBody: any content type, bad JSON = {}, 10k limit. */
export const jsonBody = (req: Request, _res: Response, next: NextFunction) => {
    if (req.method !== "POST") return next();
    let data = "";
    req.on("data", (chunk) => {
        data += chunk;
        if (data.length > 10_000) req.destroy();
    });
    req.on("end", () => {
        try {
            req.body = JSON.parse(data || "{}") ?? {};
        } catch {
            req.body = {};
        }
        next();
    });
};
