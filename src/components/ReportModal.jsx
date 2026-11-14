import { useState } from "react";
import { CircleCheck, LoaderCircle } from "lucide-react";

import { supabase } from "../lib/supabase";
import { FormError, inputClass } from "./AuthLayout";
import Modal from "./Modal";

const REASONS = [
  { value: "wrong_answer", label: "The answer or mark scheme is wrong" },
  { value: "typo", label: "Typo or wording mistake" },
  { value: "broken_image", label: "Image is missing or broken" },
  { value: "bad_video", label: "Problem with the video explanation" },
  { value: "unclear", label: "The question is unclear" },
  { value: "other", label: "Something else" },
];

export default function ReportModal({ open, onClose, questionId, userId }) {
  const [reason, setReason] = useState("wrong_answer");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const { error } = await supabase.from("question_reports").insert({
      question_id: questionId,
      user_id: userId,
      reason,
      details: details.trim() || null,
    });
    setSubmitting(false);
    if (error) {
      setError("Couldn't send your report. Please try again.");
      return;
    }
    setSent(true);
  }

  return (
    <Modal open={open} onClose={onClose} title="Report this question" maxWidth="max-w-md">
      {sent ? (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <CircleCheck className="size-9 text-emerald-500" />
          <p className="font-medium">Thanks, report sent</p>
          <p className="text-sm text-muted-foreground">We'll review this question soon.</p>
          <button
            type="button"
            onClick={onClose}
            className="mt-2 inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground"
          >
            Close
          </button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="report-reason" className="text-sm font-medium">
              What's wrong?
            </label>
            <select
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={inputClass}
            >
              {REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-details" className="text-sm font-medium">
              Details <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <textarea
              id="report-details"
              rows={4}
              maxLength={1000}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Tell us what you noticed…"
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/25"
            />
          </div>

          <FormError message={error} />

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
          >
            {submitting && <LoaderCircle className="size-4 animate-spin" />}
            Send report
          </button>
        </form>
      )}
    </Modal>
  );
}
