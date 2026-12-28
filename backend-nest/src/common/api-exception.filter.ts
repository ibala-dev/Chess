import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from "@nestjs/common";
import type { Response } from "express";

/** An error whose message is safe to send to the client. */
export class ApiError extends HttpException {
    constructor(status: number, message: string) {
        super(message, status);
    }
}

const DEFAULTS: Record<number, string> = {
    400: "Bad request",
    401: "Unauthorized",
    404: "Not found",
    429: "Too many requests"
};

/** Keeps the old `{ "error": "..." }` response shape. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
    catch(exception: unknown, host: ArgumentsHost) {
        const res = host.switchToHttp().getResponse<Response>();
        const status = exception instanceof HttpException ? exception.getStatus() : 500;
        if (status >= 500) console.error("request failed", exception);
        const error =
            exception instanceof ApiError ? exception.message : (DEFAULTS[status] ?? "Server error");
        res.status(status).json({ error });
    }
}
