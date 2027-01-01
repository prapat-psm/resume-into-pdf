/** Drizzle's own error repeats the query's values, such as an email. This one keeps only the cause's code. */
export function safeDatabaseError(error: unknown): Error {
  const cause = error instanceof Error && error.cause ? error.cause : error;
  const code = typeof cause === "object" && cause && "code" in cause ? cause.code : "unknown";
  return new Error(`Database error ${code}`);
}
