// src/components/PrerequisiteCard.jsx
//
// The question a Paper 6 stem is pointing at, when that question is not in the session.
//
// "State two conclusions for the data in your graph" is a fair question on the paper, where the
// graph was drawn two parts earlier, and an unfair one in a practice set built by skill, where the
// graph question may be nowhere. So when a row declares options.requires_row and that row is not in
// the session, this card sits above the question and carries the prerequisite's own reference, its
// context, its data and its figures. The stem can then say "your graph" and the student has the
// question behind it.
//
// It opens by default, because the rule is that the student never reads "your graph" without the
// graph behind it. It can be folded away by the student who has already read it, so a long
// prerequisite does not push the question they came for off the screen.
//
// It is a card, not a question: nothing here is answered, marked or saved.

import { useState } from "react";
import { ChevronDown, Link2 } from "lucide-react";

import { prerequisiteLabel } from "../lib/prerequisites";
import { cx } from "../lib/utils";
import Collapse from "./Collapse";
import { InlineMediaViewer, normalizeMediaList, RichStemText } from "./QuestionMedia";

export default function PrerequisiteCard({ row, className }) {
  const [open, setOpen] = useState(true);
  if (!row) return null;
  const media = normalizeMediaList(row.stem_image_urls ?? []);
  const label = prerequisiteLabel(row);

  return (
    <aside
      aria-label="The question this one refers to"
      className={cx("mt-5 rounded-2xl border border-primary/25 bg-accent/30 p-4", className)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-start gap-2 text-left"
      >
        <Link2 className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold uppercase tracking-wide text-primary">
            From the same paper
          </span>
          <span className="mt-1 block text-sm font-medium leading-relaxed">
            This question follows on from {label}, which is not part of this practice set.{" "}
            {open ? "Here is that question and the data it gives you." : "Tap to see that question again."}
          </span>
        </span>
        <ChevronDown
          className={cx("mt-0.5 size-4 shrink-0 text-muted-foreground transition", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      <Collapse open={open}>
        <div className="pt-3">
          {row.shared_stem?.trim() && (
            <RichStemText
              text={row.shared_stem}
              className="text-sm leading-relaxed text-muted-foreground"
            />
          )}
          {row.stem?.trim() && <RichStemText text={row.stem} className="mt-2 text-sm leading-relaxed" />}
          {media.length > 0 && <InlineMediaViewer media={media} className="mt-3" />}
        </div>
      </Collapse>
    </aside>
  );
}
