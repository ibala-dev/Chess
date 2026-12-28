import { Body, Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { AuthGuard, CurrentUser } from "../auth/auth.guard.js";
import type { AuthUser } from "../auth/auth.service.js";
import { ApiError } from "../common/api-exception.filter.js";
import { UsersService } from "../users/users.service.js";
import { FriendsService } from "./friends.service.js";

@Controller("api/friends")
@UseGuards(AuthGuard)
export class FriendsController {
    constructor(
        private readonly friends: FriendsService,
        private readonly users: UsersService
    ) {}

    @Get()
    async list(@CurrentUser() user: AuthUser) {
        await this.users.upsertUser(user.id, user.name);
        return this.friends.getFriends(user.id);
    }

    @Post("request")
    @HttpCode(200)
    async request(@CurrentUser() user: AuthUser, @Body() body: any) {
        const result = await this.friends.sendRequest(user.id, String(body?.userId ?? ""));
        if (result !== "ok") throw new ApiError(400, result);
        return { ok: true };
    }

    @Post("respond")
    @HttpCode(200)
    async respond(@CurrentUser() user: AuthUser, @Body() body: any) {
        const done = await this.friends.respond(user.id, String(body?.id ?? ""), body?.accept === true);
        if (!done) throw new ApiError(404, "Request not found");
        return { ok: true };
    }
}
