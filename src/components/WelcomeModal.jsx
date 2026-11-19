import { useRef } from "react";
import { BookOpenCheck, ClipboardCheck, Flame, UsersRound } from "lucide-react";

import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import Modal from "./Modal";

const TOOLS = [
  {
    icon: BookOpenCheck,
    title: "Topic Past Papers",
    ar: "أسئلة السنين الماضية مقسمة بالمنهج",
    text: "Practise real exam questions chapter by chapter, with a video explanation on every question.",
  },
  {
    icon: ClipboardCheck,
    title: "Official Mark Schemes",
    ar: "المارك سكيم الرسمي",
    text: "Check every answer against the official mark scheme and learn exactly where the marks are.",
  },
  {
    icon: Flame,
    title: "Daily Streak & Revision",
    ar: "ستريك يومي وخطة مراجعة",
    text: "Keep your daily streak going and follow a revision plan built around your weak chapters.",
  },
  {
    icon: UsersRound,
    title: "Parent Progress Reports",
    ar: "تقارير تقدمك لولي الأمر",
    text: "Share a simple progress report with your parent so they can follow how you are doing.",
  },
];

// One-time welcome for new students (profiles.onboarding_done === false). Finishing OR closing it marks it done,
// so it never pops up again. The local profile is updated first, so it stays closed even if the call is slow.
export default function WelcomeModal() {
  const { profile, patchProfile } = useAuth();
  const sent = useRef(false);
  const open = profile?.onboarding_done === false;

  function finish() {
    if (sent.current) return;
    sent.current = true;
    patchProfile({ onboarding_done: true });
    supabase.rpc("mark_onboarding_done").then(
      () => {},
      () => {} // a failed call only means it may show once more on the next login
    );
  }

  return (
    <Modal open={open} onClose={finish} title="Welcome to Pasty" maxWidth="max-w-lg">
      <div className="min-w-0 space-y-5">
        <div>
          <h3 dir="rtl" lang="ar" className="text-left text-lg font-semibold leading-snug">
            أهلاً بيك في Pasty! 👋
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">Everything you need to reach your A*, in one place.</p>
        </div>

        <ul className="space-y-3">
          {TOOLS.map(({ icon: Icon, title, ar, text }) => (
            <li key={title} className="flex min-w-0 items-start gap-3 rounded-2xl border border-border/60 bg-card p-3.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{title}</p>
                <p dir="rtl" lang="ar" className="text-left text-xs text-muted-foreground">
                  {ar}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={finish}
          className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
        >
          يلا نبدأ · Let's start
        </button>
      </div>
    </Modal>
  );
}
