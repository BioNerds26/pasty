import { useRef, useState } from "react";
import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";

import { MAX_IMAGE_MB, uploadQuestionImage } from "../../lib/admin";

// Pick pictures (or paste them into the form), upload them to the question-images bucket,
// and keep the public URLs. `pending` = pictures being uploaded from a paste.
export default function ImageUploader({ label, hint, urls, onChange, board, pending = 0 }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const working = busy || pending > 0;

  async function onPick(e) {
    const files = [...e.target.files];
    e.target.value = ""; // lets the same file be picked again
    if (files.length === 0) return;
    setBusy(true);
    setError("");
    const added = [];
    const problems = [];
    for (const file of files) {
      try {
        added.push(await uploadQuestionImage(file, board));
      } catch (err) {
        problems.push(err.message);
      }
    }
    if (added.length) onChange([...urls, ...added]);
    if (problems.length) setError(problems.join(" "));
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      <div className="text-sm font-medium">{label}</div>
      {urls.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {urls.map((url) => (
            <li key={url} className="overflow-hidden rounded-xl border border-border bg-background">
              <img src={url} alt="Uploaded preview" className="max-h-56 w-full bg-white object-contain" />
              <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2">
                <span className="text-xs text-emerald-600 dark:text-emerald-400">Uploaded</span>
                <button
                  type="button"
                  onClick={() => onChange(urls.filter((u) => u !== url))}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition hover:border-red-500/50 hover:text-red-600"
                >
                  <Trash2 className="size-3.5" /> Remove Image
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        onChange={onPick}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={working}
        className="inline-flex h-10 items-center gap-2 rounded-xl border border-dashed border-border bg-background px-4 text-sm font-medium text-muted-foreground transition hover:border-primary hover:text-foreground disabled:opacity-60"
      >
        {working ? <LoaderCircle className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
        {working ? "Uploading…" : "Add pictures"}
      </button>
      <p className="text-xs text-muted-foreground">
        {hint ?? "PNG, JPG, WEBP or GIF"}, up to {MAX_IMAGE_MB} MB each.
      </p>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
