import { connect, createServer, type AddressInfo } from "node:net";
import { afterEach, expect, it, vi } from "vitest";
import { db } from ".";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

// Neon closes connections when it goes to sleep. Without a listener that error would stop the whole server.
it("survives a connection that the database closes while idle", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const admin = await db.$client.connect(); // busy, so the next query opens a second connection
  const { rows } = await db.$client.query("select pg_backend_pid() as pid");
  await admin.query("select pg_terminate_backend($1)", [rows[0].pid]);
  await vi.waitFor(() => expect(log).toHaveBeenCalled());
  admin.release();

  expect((await db.$client.query("select 1 as one")).rows).toEqual([{ one: 1 }]);
});

it("waits for a database that is slow to wake up", async () => {
  const real = new URL(process.env.DATABASE_URL!);
  const sleeping = createServer((client) => {
    client.on("error", () => {});
    setTimeout(() => client.pipe(connect(Number(real.port), real.hostname)).pipe(client), 3_000);
  });
  await new Promise<void>((ready) => sleeping.listen(0, "127.0.0.1", ready));
  const slow = new URL(real);
  slow.port = String((sleeping.address() as AddressInfo).port);

  vi.stubEnv("DATABASE_URL", slow.href);
  vi.resetModules();
  const { db: waking } = await import(".");
  try {
    expect((await waking.$client.query("select 1 as one")).rows).toEqual([{ one: 1 }]);
  } finally {
    await waking.$client.end();
    sleeping.close();
  }
});

it("gives up on a database that stops answering", async () => {
  const started = Date.now();
  await expect(db.$client.query("select pg_sleep(12)")).rejects.toThrow("timeout");
  expect(Date.now() - started).toBeLessThan(11_500);
}, 15_000);
