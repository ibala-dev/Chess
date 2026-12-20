import { createRemoteJWKSet, jwtVerify } from "jose";

const AUTH_URL = process.env.NEON_AUTH_URL!;
const origin = new URL(AUTH_URL).origin;
const JWKS = createRemoteJWKSet(new URL(`${AUTH_URL}/.well-known/jwks.json`));

export type AuthUser = { id: string; name: string };

export async function verifyToken(token: string): Promise<AuthUser | null> {
  try {
    const { payload } = await jwtVerify(token, JWKS, { issuer: origin, audience: origin });

    const email = typeof payload.email === "string" ? payload.email : "";
    const name =
      typeof payload.name === "string" && payload.name
        ? payload.name
        : email.split("@")[0] || "Player";

    return { id: String(payload.sub), name };
  } catch {
    return null;
  }
}