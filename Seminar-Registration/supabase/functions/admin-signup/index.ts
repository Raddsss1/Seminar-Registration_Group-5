import { createClient } from "npm:@supabase/supabase-js@2.119.2";

const url = Deno.env.get("SUPABASE_URL") ?? "";
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const adminKey = Deno.env.get("ADMIN_SIGNUP_KEY") ?? "";
const origin = Deno.env.get("ADMIN_SIGNUP_ORIGIN") ?? "";
let validOrigin = false;
try {
  const parsed = new URL(origin);
  validOrigin = parsed.origin === origin && (parsed.protocol === "https:" ||
    (parsed.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname)));
} catch { /* Missing configuration fails closed. */ }
const configured = Boolean(url && serviceKey && adminKey.length >= 32 && adminKey.length <= 256 && validOrigin);
const client = configured ? createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
}) : null;

async function keyMatches(candidate: string) {
  if (!candidate || candidate.length > 256) return false;
  const [left, right] = await Promise.all([candidate, adminKey].map(value =>
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
  const a = new Uint8Array(left), b = new Uint8Array(right);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

Deno.serve(async request => {
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type, x-admin-key",
    "Cache-Control": "no-store", "Vary": "Origin",
  };
  const respond = (status: number, body: Record<string, unknown>) => Response.json(body, { status, headers });
  if (!configured || !client) return respond(503, { message: "Admin signup is not configured yet. Contact the site administrator." });
  if (request.headers.get("origin") !== origin) return respond(403, { message: "This site is not allowed to register admins." });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (!["GET", "POST"].includes(request.method)) return respond(405, { message: "Method not allowed." });
  try {
    if (request.method === "POST" && !await keyMatches(request.headers.get("x-admin-key") ?? "")) {
      return respond(403, { message: "The admin key is incorrect. Ask the site administrator for the correct key." });
    }
    const { data: readiness, error: readinessError } = await client.rpc("admin_key_signup_status");
    if (readinessError || readiness?.version !== 1 || readiness?.available !== true) {
      return respond(503, { message: "Admin signup needs a database update. The project owner must run admin-key-signup.sql." });
    }
    if (request.method === "GET") return respond(200, { available: true });
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
      return respond(415, { message: "Submit your account details as JSON." });
    }
    const reader = request.body?.getReader();
    if (!reader) return respond(400, { message: "Enter your account details." });
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) { await reader.cancel(); return respond(413, { message: "Account details are too long." }); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    let body;
    try { body = JSON.parse(new TextDecoder().decode(bytes)); }
    catch { return respond(400, { message: "Enter valid account details." }); }
    if (!body || typeof body !== "object") return respond(400, { message: "Enter valid account details." });
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email.length > 254 || !/^[a-z0-9._%+-]+@gmail\.com$/i.test(email)) {
      return respond(400, { message: "Use a Gmail address ending in @gmail.com to sign up." });
    }
    const firstName = typeof body.firstName === "string" ? body.firstName.trim() : "";
    const lastName = typeof body.lastName === "string" ? body.lastName.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      [firstName, lastName].some(name => name.length < 2 || name.length > 50) ||
      password.length < 12 || new TextEncoder().encode(password).length > 72) {
      return respond(400, { message: "Enter valid names (2–50 characters), email, and a password of at least 12 characters and at most 72 bytes." });
    }
    const { data, error } = await client.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { firstName, lastName },
      app_metadata: { event_o_admin_key_signup: true },
    });
    if (error) {
      if (["email_exists", "user_already_exists"].includes(error.code ?? "")) {
        return respond(409, { message: "This email is already registered. Use an unused email to create a new admin." });
      }
      return respond(400, { message: "Could not create the admin. Check your password requirements or contact the site administrator." });
    }
    if (!data.user?.id) throw new Error("Account not verified");
    const { data: verified, error: verificationError } = await client.rpc("admin_key_signup_verify", { p_user_id: data.user.id });
    if (verificationError || verified !== true) {
      return respond(503, { message: "The account was created, but admin access could not be verified. Ask the project owner to check the account before registering again." });
    }
    return respond(201, { created: true, email });
  } catch {
    // Never log credentials, return sessions, or retry a possibly committed request.
    return respond(503, { message: "Could not confirm signup. Try logging in as Admin before registering again." });
  }
});
