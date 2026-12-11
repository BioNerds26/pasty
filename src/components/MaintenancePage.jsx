import { Link } from "react-router-dom";
import { Cog, Settings, Wrench } from "lucide-react";

// Full white page shown to every non-admin while maintenance mode is on.
export default function MaintenancePage({ showAdminLink = true }) {
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-y-auto bg-white px-6 text-center text-slate-900" dir="ltr">
      <style>{`
        @keyframes mt-spin { to { transform: rotate(360deg); } }
        @keyframes mt-spin-rev { to { transform: rotate(-360deg); } }
        @keyframes mt-wrench { 0%,100% { transform: rotate(-18deg); } 50% { transform: rotate(18deg); } }
        @keyframes mt-dots { 0%,20% { opacity: .15; } 50% { opacity: 1; } 100% { opacity: .15; } }
        @media (prefers-reduced-motion: reduce) { .mt-anim { animation: none !important; } }
      `}</style>

      <div className="relative mb-8 h-44 w-52">
        <Cog className="mt-anim absolute left-2 top-4 size-28 text-blue-600" strokeWidth={1.5} style={{ animation: "mt-spin 8s linear infinite" }} />
        <Settings className="mt-anim absolute bottom-2 right-3 size-20 text-slate-400" strokeWidth={1.5} style={{ animation: "mt-spin-rev 6s linear infinite" }} />
        <Wrench className="mt-anim absolute right-0 top-0 size-12 origin-bottom-left text-amber-500" strokeWidth={2} style={{ animation: "mt-wrench 1.6s ease-in-out infinite" }} />
      </div>

      <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-amber-700">
        <Wrench className="size-3.5" /> Under maintenance
      </span>

      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">We're improving Pasty</h1>
      <p className="mt-3 max-w-md text-base text-slate-600">
        The website is under maintenance while we make it better for you. We'll be back very soon, thank you for your patience.
      </p>
      <p className="mt-2 max-w-md text-base text-slate-600" dir="rtl">
        الموقع تحت الصيانة حاليًا لأننا بنطوّره. هنرجع قريب جدًا، شكرًا لصبركم.
      </p>

      <div className="mt-6 flex gap-1.5" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className="mt-anim size-2.5 rounded-full bg-blue-600" style={{ animation: `mt-dots 1.4s ease-in-out ${i * 0.25}s infinite` }} />
        ))}
      </div>

      {showAdminLink && (
        <Link to="/login" className="mt-12 text-xs text-slate-400 underline-offset-2 hover:text-slate-600 hover:underline">
          Admin sign in
        </Link>
      )}
    </div>
  );
}
