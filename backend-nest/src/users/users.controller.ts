import { Controller, Get, Param, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { AuthGuard, CurrentUser } from "../auth/auth.guard.js";
import type { AuthUser } from "../auth/auth.service.js";
import { ApiError } from "../common/api-exception.filter.js";
import { ProfileService } from "./profile.service.js";
import { UsersService } from "./users.service.js";

@Controller("api")
@UseGuards(AuthGuard)
export class UsersController {
    constructor(
        private readonly users: UsersService,
        private readonly profiles: ProfileService
    ) {}

    @Get("users/search")
    async search(@CurrentUser() user: AuthUser, @Req() req: Request) {
        await this.users.upsertUser(user.id, user.name);
        const q = (new URL(req.url, "http://localhost").searchParams.get("q") ?? "").trim();
        if (q.length < 2) return { users: [] };
        return { users: await this.users.searchUsers(q.slice(0, 100), user.id) };
    }

    @Get("profile/:userId")
    async profile(@CurrentUser() user: AuthUser, @Param("userId") userId: string) {
        await this.users.upsertUser(user.id, user.name);
        const profile = await this.profiles.getProfile(userId);
        if (!profile) throw new ApiError(404, "Profile not found");
        return profile;
    }
}
