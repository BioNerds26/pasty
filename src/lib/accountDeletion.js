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
export async function deleteAccount(body) {
  let result;
  try {
    result = await supabase.functions.invoke("delete-account", { body });
  } catch (err) {
    return failure("network", detailOf(err));
  }

  const { data, error } = result;
  if (!error) {
    if (data && data.ok === true) return { ok: true };
    return failure(data?.code || "server_error", data?.error || "The server sent an unexpected reply.");
  }

  if (error.name === "FunctionsFetchError") {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return failure("network", "");
    return failure(
      "unreachable",
      `The delete-account function did not answer. It is probably not deployed yet, or the request was blocked. (${detailOf(error)})`
    );
  }

  if (error.name === "FunctionsRelayError") {
    return failure("server_error", `Supabase could not run the function. (${detailOf(error)})`);
  }

  // FunctionsHttpError (or anything else with a response): read the status and the JSON body
  const status = error.context?.status;
  const payload = await readBody(error.context);
  const code = typeof payload?.code === "string" ? payload.code : codeFromStatus(status);
  const serverText = payload?.error || payload?.message || "";
  return failure(code, serverText, status);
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
  return { ok: false, code, status, error: messageFor(code, serverText, status) };
}

// Short, clear text for each failure. Bilingual where the student sees it.
function messageFor(code, serverText, status) {
  const httpNote = status ? ` (HTTP ${status})` : "";
  switch (code) {
    case "unauthorized":
      return `Your session has expired. Please log in again. · انتهت الجلسة، سجّل الدخول من جديد.${httpNote}${serverText ? ` ${serverText}` : ""}`;
    case "forbidden":
      return `${serverText || "Only admins can delete other accounts."}${httpNote}`;
    case "admin_protected":
      return "Cannot delete an admin account. · لا يمكن حذف حساب أدمن.";
    case "bad_request":
      return `${serverText || "The request was not valid."}${httpNote}`;
    case "not_found":
      return "Account not found. It may already be deleted.";
    case "network":
      return serverText
        ? `No internet connection. Check your connection and try again. · مفيش اتصال بالإنترنت، جرّب تاني. (${serverText})`
        : "No internet connection. Check your connection and try again. · مفيش اتصال بالإنترنت، جرّب تاني.";
    case "unreachable":
      return serverText;
    case "server_error":
    default:
      return `${serverText || "Could not delete the account. Please try again. · حصلت مشكلة، جرّب تاني."}${httpNote}`;
  }
}
