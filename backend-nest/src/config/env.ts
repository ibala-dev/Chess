export function loadEnv() {
    for (const name of ["DATABASE_URL", "NEON_AUTH_URL"]) {
        if (!process.env[name]) throw new Error(`Missing required environment variable ${name}`);
    }
    return {
        databaseUrl: process.env.DATABASE_URL!,
        neonAuthUrl: process.env.NEON_AUTH_URL!,
        // Empty = allow every origin (same as the old server).
        corsOrigins: (process.env.CORS_ORIGINS ?? "")
            .split(",")
            .map((o) => o.trim().replace(/\/$/, ""))
            .filter(Boolean)
    };
}
