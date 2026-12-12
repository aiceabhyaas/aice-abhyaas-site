// Supabase Edge Function "api" for AICE Abhyaas. Deploy with verify_jwt = false (it checks its own sign-in token).
import { createClient } from "npm:@supabase/supabase-js@2";
import { handle, kvStore } from "./core.js";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const store = kvStore(sb);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "x-aa-token, content-type",
  "Access-Control-Expose-Headers": "x-aa-token, x-aa-redirect, content-disposition",
  "Access-Control-Max-Age": "86400",
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  let res: Response;
  try { res = await handle(request, store); }
  catch (e) { console.error(e); res = new Response(JSON.stringify({ error: "Something went wrong. Please try again." }), { status: 500, headers: { "Content-Type": "application/json" } }); }
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
});
