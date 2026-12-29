/** Fixed values, never read from .env.local, so a test cannot reach the real database. */
export const LOCAL_ENV = {
  DATABASE_URL: "postgres://postgres:postgres@127.0.0.1:54329/test",
  BETTER_AUTH_SECRET: "only-for-tests-on-this-machine-0123456789",
  BETTER_AUTH_URL: "http://127.0.0.1:3100",
  GOOGLE_CLIENT_ID: "test-client-id",
  GOOGLE_CLIENT_SECRET: "test-client-secret",
};
