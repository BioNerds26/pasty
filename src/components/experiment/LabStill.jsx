// src/components/experiment/LabStill.jsx
//
// The small still of a bench that goes on a hub card: the thing a student will actually be doing,
// not a generic icon. Two drawings, one per lab, in the same palette as the benches themselves.
//
// Decorative on purpose: the card's title and promise already say which lab it is, so the still is
// hidden from a screen reader.
export function EnzymeStill({ className }) {
  return (
    <svg viewBox="0 0 96 72" className={className} aria-hidden="true">
      <rect x="6" y="34" width="84" height="30" rx="6" fill="#e0f2fe" stroke="#0369a1" strokeWidth="2" />
      <path d="M12 44 h72" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" />
      <path d="M38 10 h20 v26 a10 10 0 0 1 -20 0 z" fill="#ffffff" stroke="#0369a1" strokeWidth="2" />
      <path d="M39 30 h18 v6 a9 9 0 0 1 -18 0 z" fill="#1e293b" />
      <rect x="36" y="6" width="24" height="4" rx="2" fill="#0369a1" />
      <path d="M74 12 v30" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
      <path d="M74 26 v16" stroke="#b91c1c" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="74" cy="46" r="4.5" fill="#b91c1c" />
    </svg>
  );
}

export function PhotosynthesisStill({ className }) {
  return (
    <svg viewBox="0 0 96 72" className={className} aria-hidden="true">
      <circle cx="18" cy="24" r="9" fill="#fde68a" stroke="#b45309" strokeWidth="2" />
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d={`M30 ${16 + i * 8} h14`}
          stroke="#f59e0b"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeDasharray="3 3"
        />
      ))}
      <path d="M56 20 v34 a6 6 0 0 0 6 6 h24 a6 6 0 0 0 6 -6 v-34" fill="#e0f2fe" stroke="#0369a1" strokeWidth="2" />
      <path d="M62 44 c4 -10 8 2 12 -6 c4 -8 8 4 12 -2" fill="none" stroke="#15803d" strokeWidth="2" strokeLinecap="round" />
      <circle cx="70" cy="34" r="2" fill="#0369a1" />
      <circle cx="78" cy="28" r="1.6" fill="#0369a1" />
      <circle cx="84" cy="36" r="1.4" fill="#0369a1" />
    </svg>
  );
}

export default function LabStill({ labKey, className }) {
  if (labKey === "photosynthesis_lab") return <PhotosynthesisStill className={className} />;
  return <EnzymeStill className={className} />;
}
