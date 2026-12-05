import { useEffect, useState } from "react";
import { LoaderCircle, Trash2 } from "lucide-react";

import { Field, FormError, inputClass } from "../AuthLayout";
import Modal from "../Modal";
import { deleteAccount } from "../../lib/accountDeletion";

// Admin permanently deletes a student's account. The admin must type the student's exact username.
// Calls the delete-account Edge Function in admin mode; the server refuses admin accounts.
export default function DeleteStudentModal({ student, onClose, onDeleted }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // A fresh start for every student
  useEffect(() => {
    setTyped("");
    setError("");
    setBusy(false);
  }, [student?.id]);

  const expected = student?.username ?? "";
  const ready = Boolean(expected) && typed === expected && !busy;

  async function confirm() {
    if (!ready) return;
    setBusy(true);
    setError("");
    const result = await deleteAccount({ mode: "admin", target_user_id: student.id });
    if (!result.ok) {
      setBusy(false);
      setError(result.error);
      return;
    }
    onDeleted(student);
    onClose();
  }

  return (
    <Modal
      open={Boolean(student)}
      onClose={busy ? () => {} : onClose}
      title="Delete student account · حذف الحساب"
      maxWidth="max-w-lg"
    >
      {student && (
        <div className="space-y-4 text-sm">
          <p>
            You are about to permanently delete <strong>{student.full_name || "this student"}</strong> (
            <span className="font-mono">@{student.username || "no username"}</span>).
          </p>
          <p className="text-red-600 dark:text-red-400">
            All of their progress, answers, bookmarks, study plan, subscription and referral data will be erased. This
            cannot be undone.
          </p>
          <p className="text-muted-foreground" dir="rtl">
            هيتم مسح حساب الطالب نهائياً مع كل تقدمه وإجاباته وبياناته. ومش هينفع ترجع الحاجة دي تاني.
          </p>
          {!expected && (
            <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-amber-700 dark:text-amber-300">
              This account has no username, so it cannot be confirmed this way.
            </p>
          )}
          <Field label={`Type the username "${expected}" to confirm`} id="delete-student-confirm">
            <input
              id="delete-student-confirm"
              autoComplete="off"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className={inputClass}
              placeholder={expected}
              disabled={!expected}
            />
          </Field>
          <FormError message={error} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium transition hover:bg-muted disabled:opacity-60"
            >
              Cancel · إلغاء
            </button>
            <button
              type="button"
              onClick={confirm}
              disabled={!ready}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              Delete Account · حذف الحساب
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
