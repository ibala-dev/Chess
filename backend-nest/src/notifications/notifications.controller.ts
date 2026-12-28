import { Body, Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { AuthGuard, CurrentUser } from "../auth/auth.guard.js";
import type { AuthUser } from "../auth/auth.service.js";
import { ApiError } from "../common/api-exception.filter.js";
import { NotificationsService } from "./notifications.service.js";

@Controller("api/notifications")
@UseGuards(AuthGuard)
export class NotificationsController {
    constructor(private readonly notifications: NotificationsService) {}

    @Get()
    async list(@CurrentUser() user: AuthUser) {
        return {
            notifications: await this.notifications.list(user.id),
            unreadCount: await this.notifications.unreadCount(user.id)
        };
    }

    @Post("read")
    @HttpCode(200)
    async read(@CurrentUser() user: AuthUser, @Body() body: any) {
        const ids: unknown = body?.ids;
        const valid = Array.isArray(ids) && ids.length <= 100 && ids.every((i) => typeof i === "string");
        if (ids !== undefined && !valid) throw new ApiError(400, "ids must be an array of strings");
        return { ok: true, unreadCount: await this.notifications.markRead(user.id, ids as string[] | undefined) };
    }
}
