import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";

/** Google sends the user back here: /api/auth/callback/google */
export const { GET, POST } = toNextJsHandler((request) => getAuth().handler(request));
