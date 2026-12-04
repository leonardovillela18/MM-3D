export const maxUploadBytes = (process.env.VERCEL === "1" || process.env.TURSO_DATABASE_URL ? 3 : 12) * 1024 * 1024;
