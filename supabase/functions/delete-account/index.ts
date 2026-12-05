// Supabase Edge Function: delete-account  (Pasty Stage 13, account deletion)
//
// Plain Deno + fetch ONLY. No imports, no supabase-js.
// Deploy with "Verify JWT" ON (Supabase checks the login token before this code runs; we also check it below).
//
// Environment (Supabase provides these automatically):
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
//
// What the browser sends:
//   { mode: "self" }                                       -> the signed-in student deletes their own account
//   { mode: "admin", target_user_id: "<uuid>" }            -> an admin deletes a student's account
//
// Rules:
//   - Admin accounts can never be deleted (HTTP 403), by anyone, including themselves.
//   - Deleting the auth user removes the profile and every row that cascades from it
//     (see supabase/migrations/2026-12-05_11_account-deletion.sql).
//   - No token, key or user e-mail is ever written to the logs or sent back.
//
// Replies: { ok: true } on success, or { ok: false, code, error } with an HTTP status.

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

function fail(status: number, code: string, error: string): Response {
  return json({ ok: false, code, error }, status);
}

// The caller's login token, from "Authorization: Bearer <token>"
function bearerToken(req: Request): string {
  const header = req.headers.get("Authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

// Who is calling? Supabase Auth returns the user for a valid token. Null when the token is not valid.
async function callerFrom(token: string): Promise<{ id: string } | null> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON_KEY || SERVICE_KEY, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const user = await res.json().catch(() => null);
  return user && typeof user.id === "string" ? { id: user.id } : null;
}

// Runs public.is_admin(uid) with the service key. True only for an admin account.
async function isAdmin(uid: string): Promise<boolean> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_admin`, {
    method: "POST",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ uid }),
  });
  if (!res.ok) return false;
  return (await res.json().catch(() => false)) === true;
}

// The target's profile flags, read with the service key (bypasses row security on purpose).
async function targetFlags(id: string): Promise<{ found: boolean; isAdminAccount: boolean } | null> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/profiles?select=role,is_admin&id=eq.${encodeURIComponent(id)}`,
    {
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, Accept: "application/json" },
    }
  );
  if (!res.ok) return null;
  const rows = (await res.json().catch(() => null)) as Array<{ role?: string; is_admin?: boolean }> | null;
  if (!Array.isArray(rows)) return null;
  if (rows.length === 0) return { found: false, isAdminAccount: false };
  const row = rows[0];
  return { found: true, isAdminAccount: row.role === "admin" || row.is_admin === true };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return fail(405, "method_not_allowed", "Use POST.");
  if (!SUPABASE_URL || !SERVICE_KEY) return fail(500, "server_error", "The server is not set up for account deletion yet.");

  // 1. Who is calling?
  const token = bearerToken(req);
  if (!token) return fail(401, "unauthorized", "Please log in first.");
  const caller = await callerFrom(token);
  if (!caller) return fail(401, "unauthorized", "Your session has expired. Please log in again.");

  // 2. What do they want?
  let body: { mode?: unknown; target_user_id?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return fail(400, "bad_request", "The request body must be JSON.");
  }
  const mode = body.mode;
  if (mode !== "self" && mode !== "admin") {
    return fail(400, "bad_request", "mode must be 'self' or 'admin'.");
  }

  let targetId: string;
  if (mode === "self") {
    targetId = caller.id;
  } else {
    if (!(await isAdmin(caller.id))) return fail(403, "forbidden", "Only admins can delete other accounts.");
    const wanted = typeof body.target_user_id === "string" ? body.target_user_id.trim() : "";
    if (!UUID_RE.test(wanted)) return fail(400, "bad_request", "target_user_id must be a valid user id.");
    targetId = wanted;
  }

  // 3. Hard safety check: admin accounts are never deleted
  const flags = await targetFlags(targetId);
  if (!flags) return fail(500, "server_error", "Could not check the account. Please try again.");
  if (flags.isAdminAccount) return fail(403, "admin_protected", "Cannot delete an admin account");
  if (mode === "admin" && !flags.found) return fail(404, "not_found", "Account not found.");

  // 4. Delete the auth user. The profile and the cascading rows go with it.
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(targetId)}`, {
    method: "DELETE",
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
  });
  if (res.status === 404) return fail(404, "not_found", "Account not found.");
  if (!res.ok) return fail(500, "server_error", "Could not delete the account. Please try again.");

  return json({ ok: true });
});
