import { useAuth } from "../lib/auth";
import { WHATSAPP_NUMBER, waDigits } from "../lib/plan";
import { configFor, paperShort, sessionLabel } from "../lib/practice";
import { useUpgrade } from "../lib/upgrade";
import { cx } from "../lib/utils";

const BUTTON_CLASS =
  "inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70";

// WhatsApp glyph (lucide-react no longer ships brand icons)
function WhatsAppIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.04 21.8h-.01a9.8 9.8 0 0 1-5-1.37l-.36-.21-3.72.98.99-3.62-.23-.37a9.8 9.8 0 0 1-1.5-5.22c0-5.42 4.41-9.83 9.84-9.83a9.8 9.8 0 0 1 6.95 2.88 9.77 9.77 0 0 1 2.88 6.95c0 5.42-4.41 9.83-9.84 9.83zM20.5 3.5A11.8 11.8 0 0 0 12.04 0C5.5 0 .17 5.33.17 11.88c0 2.09.55 4.13 1.59 5.93L0 24l6.3-1.65a11.85 11.85 0 0 0 5.73 1.46h.01c6.54 0 11.87-5.33 11.87-11.88 0-3.17-1.23-6.15-3.41-8.43z" />
    </svg>
  );
}

// The text the WhatsApp chat opens with: enough to find the exact question on the admin side
export function buildAssistantMessage(question) {
  const stem = String(question.stem ?? "").replace(/\s+/g, " ").trim();
  const snippet = stem ? (stem.length > 60 ? `${stem.slice(0, 60)}...` : stem) : "(picture question)";
  const exam = question.year
    ? [question.session ? sessionLabel(question.session) : null, question.year].filter(Boolean).join(" ")
    : null;

  const lines = [
    "Hi, I need help with a Pasty question.",
    `Board: ${configFor(question.board).short}`,
    `Chapter: ${
      question.topic ? `${question.topic.chapter_number}. ${question.topic.title}` : "—"
    }`,
    `Source code: ${question.source_code || "—"}`,
  ];
  if (exam) lines.push(`Exam: ${exam}`);
  if (question.paper) lines.push(`Paper: ${paperShort(question.paper)}`);
  lines.push(`Question: ${snippet}`);
  return lines.join("\n");
}

/*
  "Ask an Assistant" button for a question or part card.
  Pro students (and admins) open a WhatsApp chat with the question details already typed.
  Free and expired students see the same button; it opens the upgrade pop-up instead.
*/
export default function AssistantHelp({ question, className }) {
  const { isPro } = useAuth();
  const { openUpgrade } = useUpgrade();
  const digits = waDigits(WHATSAPP_NUMBER);

  const content = (
    <>
      <WhatsAppIcon className="size-5 text-[#25D366]" />
      Ask an Assistant
    </>
  );

  if (!isPro || !digits) {
    return (
      <button
        type="button"
        onClick={() => openUpgrade("Ask an Assistant is part of Pasty Pro.")}
        className={cx(BUTTON_CLASS, className)}
      >
        {content}
      </button>
    );
  }

  const href = `https://wa.me/${digits}?text=${encodeURIComponent(buildAssistantMessage(question))}`;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cx(BUTTON_CLASS, className)}>
      {content}
    </a>
  );
}
