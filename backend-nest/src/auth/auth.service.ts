import { Injectable } from "@nestjs/common";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { loadEnv } from "../config/env.js";

export type AuthUser = { id: string; name: string };

@Injectable()
export class AuthService {
    private readonly origin: string;
    private readonly jwks: ReturnType<typeof createRemoteJWKSet>;

    constructor() {
        const url = loadEnv().neonAuthUrl;
        this.origin = new URL(url).origin;
        this.jwks = createRemoteJWKSet(new URL(`${url}/.well-known/jwks.json`));
    }

    async verifyToken(token: string): Promise<AuthUser | null> {
        try {
            const { payload } = await jwtVerify(token, this.jwks, {
                issuer: this.origin,
                audience: this.origin
            });
            if (!payload.sub) return null;

            const email = typeof payload.email === "string" ? payload.email : "";
            const name =
                typeof payload.name === "string" && payload.name
                    ? payload.name
                    : email.split("@")[0] || "Player";

            return { id: payload.sub, name };
        } catch {
            return null;
        }
    }
}
