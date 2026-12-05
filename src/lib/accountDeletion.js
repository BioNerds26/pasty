import { supabase } from "./supabase";

// Calls the delete-account Edge Function (see supabase/functions/delete-account/index.ts).
// Always resolves to a plain object: { ok: true } or { ok: false, code, error }. Never throws.
// body: { mode: "self" } for a student deleting their own account,
//       { mode: "admin", target_user_id } for an admin deleting a student.
export async function deleteAccount(body) {
  try {
    const { data, error } = await supabase.functions.invoke("delete-account", { body });
    if (error) {
      let payload = null;
      try {
        payload = await error.context?.json?.();
      } catch {
        payload = null;
      }
      const code = payload?.code ?? (error.name === "FunctionsFetchError" ? "network" : "server_error");
      return { ok: false, code, error: friendlyError(code, payload?.error) };
    }
    if (data && data.ok === true) return { ok: true };
    return { ok: false, code: data?.code ?? "server_error", error: friendlyError(data?.code, data?.error) };
  } catch {
    return { ok: false, code: "network", error: friendlyError("network") };
  }
}

// Short, clear text for each failure. Bilingual where the student sees it.
function friendlyError(code, fallback) {
  switch (code) {
    case "unauthorized":
      return "Your session has expired. Please log in again. · انتهت الجلسة، سجّل الدخول من جديد.";
    case "forbidden":
      return "Only admins can delete other accounts.";
    case "admin_protected":
      return "Cannot delete an admin account. · لا يمكن حذف حساب أدمن.";
    case "not_found":
      return "Account not found. It may already be deleted.";
    case "network":
      return "No connection. Check your internet and try again. · مفيش اتصال بالإنترنت، جرّب تاني.";
    default:
      return fallback || "Could not delete the account. Please try again. · حصلت مشكلة، جرّب تاني.";
  }
}
