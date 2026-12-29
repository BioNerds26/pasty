import { useMemo, useState } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { cx } from "../../lib/utils";
import { reviewBankDraft } from "../../lib/bankAuthoring";

// Authoring a bank question: paste the printed list once, say which key the part accepts, and the
// panel says whether the row can be saved. The same reviewer the tests use runs here, so what the
// admin sees is what the save path will refuse.
export default function BankSelectionEditor({ value = {}, onChange }) {
  const [header, setHeader] = useState(value.bankHeader ?? "");
  const [paste, setPaste] = useState(
    value.paste ??
      (Array.isArray(value.bank) ? value.bank.map((item) => `${item.key} | ${item.text}`).join("\n") : "")
  );
  const [keyLabel, setKeyLabel] = useState(value.keyLabel ?? "letter");
  const [allowReuse, setAllowReuse] = useState(value.allowReuse ?? true);
  const [correctKey, setCorrectKey] = useState(
    Array.isArray(value.accepted) ? value.accepted.join(", ") : value.accepted ?? value.correct_option ?? ""
  );

  const review = useMemo(
    () =>
      reviewBankDraft({
        header,
        paste,
        keyLabel,
        allowReuse,
        correctKey: String(correctKey)
          .split(",")
          .map((key) => key.trim())
          .filter(Boolean),
      }),
    [header, paste, keyLabel, allowReuse, correctKey]
  );

  const emit = (next) => {
    onChange?.({
      ...next,
      options: review.options,
      accepted: review.accepted,
      problems: review.problems,
    });
  };

  return (
    <div className="space-y-4 rounded-xl border border-border/60 p-4">
      <div>
        <label className="mb-1 block text-xs font-semibold text-muted-foreground">
          العنوان المطبوع فوق القائمة
        </label>
        <input
          value={header}
          onChange={(event) => {
            setHeader(event.target.value);
            emit({ bankHeader: event.target.value, paste, keyLabel, allowReuse, correctKey });
          }}
          placeholder="Some symbol equations and word equations, A to J, are shown."
          className="min-h-11 w-full rounded-lg border border-border/60 bg-card px-3 text-sm"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-muted-foreground">
          القائمة — عنصر في كل سطر. اكتب <code>A | </code> قبل العنصر لو الورقة بتطبع حرف، أو سيبه من غير حرف.
        </label>
        <textarea
          value={paste}
          onChange={(event) => {
            setPaste(event.target.value);
            emit({ bankHeader: header, paste: event.target.value, keyLabel, allowReuse, correctKey });
          }}
          rows={8}
          dir="ltr"
          className="w-full rounded-lg border border-border/60 bg-card p-3 font-mono text-xs"
        />
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-muted-foreground">الشيب بيعرض إيه</label>
          <select
            value={keyLabel}
            onChange={(event) => {
              setKeyLabel(event.target.value);
              emit({ bankHeader: header, paste, keyLabel: event.target.value, allowReuse, correctKey });
            }}
            className="min-h-11 rounded-lg border border-border/60 bg-card px-3 text-sm"
          >
            <option value="letter">حرف (A · B · C)</option>
            <option value="name">اسم المادة (ammonia)</option>
            <option value="symbol">رمز العنصر (Li)</option>
            <option value="number">رقم من قائمة مرقّمة (1 · 2 · 3)</option>
          </select>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={allowReuse}
            onChange={(event) => {
              setAllowReuse(event.target.checked);
              emit({ bankHeader: header, paste, keyLabel, allowReuse: event.target.checked, correctKey });
            }}
          />
          العنصر ينفع يتكرر («may be used more than once»)
        </label>

        <div>
          <label className="mb-1 block text-xs font-semibold text-muted-foreground">
            المفتاح (حرف أو أكتر، مفصولين بفاصلة)
          </label>
          <input
            value={correctKey}
            onChange={(event) => {
              setCorrectKey(event.target.value);
              emit({ bankHeader: header, paste, keyLabel, allowReuse, correctKey: event.target.value });
            }}
            placeholder="B"
            className="min-h-11 w-32 rounded-lg border border-border/60 bg-card px-3 text-sm"
          />
        </div>
      </div>

      <div
        className={cx(
          "rounded-lg border p-3 text-sm",
          review.ok ? "border-emerald-500/40 bg-emerald-500/5" : "border-red-500/40 bg-red-500/5"
        )}
        role="status"
      >
        {review.ok ? (
          <p className="flex items-center gap-2 font-semibold text-emerald-700">
            <CircleCheck className="size-4" /> جاهز للحفظ — {review.items.length} عنصر، المفتاح{" "}
            {review.accepted.join(" / ")}
          </p>
        ) : (
          <ul className="space-y-1 text-red-700">
            {review.problems.map((problem) => (
              <li key={problem} className="flex items-start gap-2">
                <CircleAlert className="mt-0.5 size-4 shrink-0" /> {problem}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
