// src/components/DodoSays.jsx
//
// Dodo, speaking: her face and a bubble with the line. One line, or two short ones, and she stops.
// She is not a chat box. Used where she is the one talking to the student - at signup, in the
// welcome challenge, and in the lab.
import { cx } from "../lib/utils";

export default function DodoSays({ lines = [], className }) {
  const text = lines.filter((line) => Boolean(line && String(line).trim()));
  if (!text.length) return null;
  return (
    <div className={cx("dodo-says", className)}>
      <span className="dodo-says__face" aria-hidden="true" />
      <div className="dodo-says__bubble">
        {text.map((line, i) => (
          <p key={i} className={i ? "mt-1.5" : undefined}>
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}
