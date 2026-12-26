// src/components/experiment/LabHint.jsx
//
// The link from a question to the lab that teaches it.
//
// A student practising a Paper 6 question is the one person on the site who most needs the bench, and
// until now the only way to find it was to browse to the Lab page. This says, in one line, which
// experiment this question comes from, and opens it.
//
// It draws nothing unless the lab's own switch says this visitor may open it, so a question never
// points at a lab that would answer with "not open yet".
import { ArrowRight, FlaskConical } from "lucide-react";
import { Link } from "react-router-dom";

import { useFeature } from "../../lib/features";

export default function LabHint({ lab, className = "" }) {
  const feature = useFeature(lab.key);
  if (!feature.visible) return null;

  return (
    <Link
      to={lab.path}
      className={`mt-4 flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-[12px] leading-snug text-foreground transition hover:border-primary/60 ${className}`}
    >
      <FlaskConical className="size-4 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        This experiment teaches this question: <span className="font-semibold">{lab.title}</span>
      </span>
      <ArrowRight className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
    </Link>
  );
}
