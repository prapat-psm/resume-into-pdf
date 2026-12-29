const REQUIRED = ["DATABASE_URL", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"];

/** Names every missing setting in the log when the server starts. Until they are set, each page answers 500. */
export function checkEnv(env: Record<string, string | undefined>): void {
  const missing = REQUIRED.filter((name) => !env[name]);
  if (missing.length > 0) throw new Error(`Missing settings: ${missing.join(", ")}. See .env.example`);
}
