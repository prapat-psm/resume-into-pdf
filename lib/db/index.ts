import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// Connects on the first query, not here, so the app builds without a database.
// Neon sleeps when nobody uses it: ten seconds is enough for it to wake up.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10_000 });

// Without a listener, a connection that Neon closes while idle would stop the whole server.
pool.on("error", () => console.error("An idle database connection was closed"));

export const db = drizzle(pool);
