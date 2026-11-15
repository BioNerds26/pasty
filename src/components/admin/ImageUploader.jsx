import { useRef, useState } from "react";
import { ImagePlus, LoaderCircle, X } from "lucide-react";

import { MAX_IMAGE_MB, uploadQuestionImage } from "../../lib/admin";

// Pick pictures, upload them to the question-images bucket, and keep the public URLs.
export default function ImageUploader({ label, hint, urls, onChange, board }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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
        <ul className="flex flex-wrap gap-3">
          {urls.map((url) => (
            <li key={url} className="relative">
              <img
                src={url}
                alt=""
                className="size-24 rounded-lg border border-border bg-white object-contain"
              />
              <button
                type="button"
                onClick={() => onChange(urls.filter((u) => u !== url))}
                aria-label="Remove picture"
                className="absolute -right-2 -top-2 inline-flex size-6 items-center justify-center rounded-full bg-destructive text-white shadow"
              >
                <X className="size-3.5" />
              </button>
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
        disabled={busy}
        className="inline-flex h-10 items-center gap-2 rounded-xl border border-dashed border-border bg-background px-4 text-sm font-medium text-muted-foreground transition hover:border-primary hover:text-foreground disabled:opacity-60"
      >
        {busy ? <LoaderCircle className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
        {busy ? "Uploading…" : "Add pictures"}
      </button>
      <p className="text-xs text-muted-foreground">
        {hint ?? "PNG, JPG, WEBP or GIF"}, up to {MAX_IMAGE_MB} MB each.
      </p>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
