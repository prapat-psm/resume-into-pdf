import { getAuth } from "@/lib/auth";
import { safeDatabaseError } from "@/lib/db/error";

/**
 * Google sends the user back here. It is the only address of Better Auth that is open: sign-in and sign-out are
 * server actions, and its other addresses let anyone write to the database.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    return await getAuth().handler(request);
  } catch (error) {
    console.error(`[auth] Sign-in failed: ${safeDatabaseError(error).message}`);
    return new Response(null, { status: 303, headers: { location: "/?login=failed" } });
  }
}
