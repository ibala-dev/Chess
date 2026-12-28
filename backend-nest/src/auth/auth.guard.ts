import { type CanActivate, createParamDecorator, type ExecutionContext, Injectable } from "@nestjs/common";
import { ApiError } from "../common/api-exception.filter.js";
import { AuthService, type AuthUser } from "./auth.service.js";

@Injectable()
export class AuthGuard implements CanActivate {
    constructor(private readonly auth: AuthService) {}

    async canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest();
        const header: string = req.headers.authorization ?? "";
        const token = header.startsWith("Bearer ") ? header.slice(7) : "";
        const user = token ? await this.auth.verifyToken(token) : null;
        if (!user) throw new ApiError(401, "Unauthorized");
        req.user = user;
        return true;
    }
}

export const CurrentUser = createParamDecorator(
    (_data: unknown, context: ExecutionContext): AuthUser => context.switchToHttp().getRequest().user
);
