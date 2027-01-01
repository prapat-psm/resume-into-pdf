import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { LOCAL_ENV } from "./local-env";

export default async function migrateLocalDatabase() {
  const db = drizzle(LOCAL_ENV.DATABASE_URL);
  await migrate(db, { migrationsFolder: "drizzle" });
  await db.$client.end();
}
