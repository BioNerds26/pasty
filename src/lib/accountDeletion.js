import { WHATSAPP_NUMBER, waDigits } from "./plan";
import { supabase } from "./supabase";

// Calls the delete-account Edge Function (see supabase/functions/delete-account/index.ts).
// Always resolves to a plain object: { ok: true } or { ok: false, code, error }. Never throws.
// body: { mode: "self" } for a student deleting their own account,
//       { mode: "admin", target_user_id } for an admin deleting a student.
//
// supabase-js reports three different kinds of failure, and each gets its own message:
//   FunctionsFetchError  -> the request never got a reply (offline, or the function is not deployed:
//                           the gateway then answers the CORS preflight with a 404 and no CORS headers)
//   FunctionsHttpError   -> the function answered with an error status; its JSON body says why
//   FunctionsRelayError  -> Supabase could not run the function
//
// `error` is the sentence the person reads. Someone deleting their account is deciding whether it
// happened, so that sentence says what the state is and what to do next. The function name, the error
// name and the HTTP status go to the console instead (logForOwner), where the site owner can read them.
export async function deleteAccount(body) {
  let result;
  try {
    result = await supabase.functions.invoke("delete-account", { body });
  } catch (err) {
    logForOwner("the request threw", detailOf(err));
    return failure("network");
  }

  const { data, error } = result;
  if (!error) {
    if (data && data.ok === true) return { ok: true };
    logForOwner("the reply was not ok", data);
    return failure(data?.code || "server_error");
  }

  if (error.name === "FunctionsFetchError") {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return failure("network");
    logForOwner("no reply (usually not deployed, or the request was blocked before it answered)", detailOf(error));
    return failure("unreachable");
  }

  if (error.name === "FunctionsRelayError") {
    logForOwner("Supabase could not run the function", detailOf(error));
    return failure("server_error");
  }

  // FunctionsHttpError (or anything else with a response): read the status and the JSON body
  const status = error.context?.status;
  const payload = await readBody(error.context);
  const code = typeof payload?.code === "string" ? payload.code : codeFromStatus(status);
  const serverText = payload?.error || payload?.message || "";
  logForOwner("the server refused", { status, code, serverText });
  return failure(code, serverText, status);
}

// For the site owner only: the console keeps the technical detail that must never reach the person.
function logForOwner(what, detail) {
  if (typeof console === "undefined" || typeof console.error !== "function") return;
  console.error(`delete-account: ${what}`, detail ?? "");
}

// Reads the reply body once: JSON when it is JSON, otherwise the first part of the text.
async function readBody(response) {
  if (!response || typeof response.text !== "function") return null;
  try {
    const text = await response.text();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return { message: text.slice(0, 200) };
    }
  } catch {
    return null;
  }
}

function codeFromStatus(status) {
  switch (status) {
    case 400:
      return "bad_request";
    case 401:
      return "unauthorized";
    case 403:
      return "forbidden";
    case 404:
      return "not_found";
    case 405:
      return "method_not_allowed";
    default:
      return status ? `http_${status}` : "server_error";
  }
}

function detailOf(err) {
  const text = err && typeof err.message === "string" ? err.message : "";
  return text.slice(0, 200);
}

// Builds the failure object shown in the UI. `serverText` is what the server said, when it said anything.
function failure(code, serverText = "", status) {
  return { ok: false, code, status, error: messageFor(code, serverText) };
}

// Short, clear text for each failure. Bilingual where the student sees it.
// No function names, no error names, no status codes: none of those tell the person what they need to know.
function messageFor(code, serverText) {
  switch (code) {
    case "unauthorized":
      return "Your session has expired. Please log in again. If you cannot log in, the account may already be deleted. · انتهت الجلسة، سجّل الدخول من جديد. ولو مش قادر تدخل، ممكن الحساب يكون اتحذف خلاص.";
    case "forbidden":
      return serverText || "Only admins can delete other accounts.";
    case "admin_protected":
      return "Cannot delete an admin account. · لا يمكن حذف حساب أدمن.";
    case "bad_request":
      return serverText || "The request was not valid.";
    case "not_found":
      return "Account not found. It may already be deleted.";
    case "network":
      return "The request did not go through. Check your connection and try again. · الطلب مالمحش، اتأكد من النت وجرّب تاني.";
    case "unreachable": {
      const wa = waDigits(WHATSAPP_NUMBER);
      const en = `Your account was not deleted. The request did not get through, and deletion is all or nothing, so nothing is half-deleted. Check your connection and press Delete My Account again.${wa ? ` If it still does not work, message us on WhatsApp: ${wa}.` : ""}`;
      const ar = `حسابك مااتحذفش. الطلب مالمحش للسيرفر، والحذف يا كله يا مفيش، فمفيش نص حذف. اتأكد من النت وادوس «حذف حسابي نهائياً» تاني.${wa ? ` ولو لسه مش شغال، ابعتلنا على واتساب: ${wa}.` : ""}`;
      return `${en} · ${ar}`;
    }
    case "server_error":
    default:
      return "Could not delete the account. Please try again. · حصلت مشكلة، جرّب تاني.";
  }
}
