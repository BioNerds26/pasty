import { useState } from "react";

// Dashboard greeting pool. "{name}" is replaced with the student's first name.
// Rules, after a pass over the whole pool in December 2026: facts only, nothing that judges the
// student or infers intent from a page view, and no gender anywhere, including vocatives. If a line
// has nothing true to say, it says nothing. See greetingText() below for how {name} is dropped.
export const MOTIVATIONAL_GREETINGS = [
  "ربع ساعة تركيز بتتحسب.",
  "كل سؤال بتحله بيتسجل في تقريرك.",
  "الجو جو حل.. افتح شابتر وانطلق!",
  "الشابترز المجانية مفتوحة دايماً.",
  "فكك من الـ Overthinking وركز في السؤال!",
  "كل إجابة بتسجلها بتفضل في حسابك.",
  "سؤال واحد النهاردة أحسن من ولا حاجة.",
  "الغلط هنا مش بيتحسب في الامتحان.",
  "جرّب، والغلط مش بيوقف حاجة.",
  "هتحل كام سؤال النهاردة يا {name}؟",
  "لو حليت النهاردة، اليوم بيتحسب في أيام مذاكرتك.",
  "هات مشروبك ويلا نروق على الـ Biology!",
  "إجاباتك بتتسجل، وتقدر ترجع تراجعها في أي وقت.",
  "أحلى إحساس لما تلقط فكرة السؤال لوحدك!",
  "كل سؤال بتحله بيظهر في تقرير الأسبوع.",
  "أهلاً بيك! تحب تبدأ بأنهي شابتر؟",
  "المذاكرة هنا بتتقاس بالأسئلة اللي بتحلها.",
  "بعد ما تجاوب، بتشوف الإجابة الصح.",
  "عاش يا {name}! يلا نشوف النهاردة.",
  "سؤال ورا سؤال، وإجاباتك بتتسجل.",
  "أيام مذاكرتك بتزيد يوم كل ما تحل.",
  "الجد بيبدأ بأول سؤال.",
  "يوم جديد، وشابتر جديد لو عايز.",
  "كل إجابة صح بتتحسب ليك.",
  "يلا نحل شوية.",
  "إحنا هنا معاك، سؤال بسؤال.",
  "نقفل شابتر جديد؟",
  "ابدأ بسؤال واحد.",
  "ورينا إجاباتك النهاردة.",
  "منور يا {name}.. نبدأ بأنهي شابتر؟",
  "يوم جديد، وأسئلة جديدة.",
  "الـ Streak بيتحسب من الأيام اللي بتحل فيها.",
  "دوس بنزين، الأسئلة مستنياك.",
  "الشابتر اللي مش فاهمه، ابدأ بيه.",
  "عاش يا {name}، كمل.",
  "شابتر النهاردة إيه؟",
  "اختار الشابتر وانطلق!",
  "يلا يا {name}، سؤال واحد بس.",
  "سؤال كمان، وبيتسجل.",
  "تتحدى نفسك النهاردة؟",
  "المارك سيم مستنيك بعد الإجابة.",
  "وقت الجد بدأ.. يلا نحل!",
  "الأسئلة مستنياك، اختار وابدأ.",
  "أهلاً بيك في Pasty.",
  "شوية تركيز على سؤال واحد.",
  "كل سؤال بيتسجل.. يلا نبدأ!",
  "حل النهاردة، والسلسلة تكمل.",
  "خمس أسئلة ورا بعض النهاردة؟",
  "النهاردة يوم جديد يا {name}.",
  "مفيش مستحيل.. ادخل وحل!",
  "السكور بيتحسب من إجاباتك.",
  "التارجت النهاردة: شابتر واحد.",
  "سخن دماغك.. أول سؤال مستنيك!",
  "يومك يا {name}، ابدأ براحتك.",
  "يلا نخلص على الـ Past Papers!",
  "ابدأ من أي شابتر تحبه.",
];

const STORAGE_KEY = "pasty_greeting_idx";

function randomIndex() {
  return Math.floor(Math.random() * MOTIVATIONAL_GREETINGS.length);
}

// The phrase is picked once per visit (browser-tab session) and kept in sessionStorage, so re-renders and
// navigating back to the dashboard never change it; a new visit picks a fresh one.
// sessionStorage can throw (private mode, blocked storage), so every access is wrapped: we then just
// pick a random phrase for this mount.
function readOrPickIndex() {
  try {
    const stored = Number.parseInt(sessionStorage.getItem(STORAGE_KEY) ?? "", 10);
    if (Number.isInteger(stored) && stored >= 0 && stored < MOTIVATIONAL_GREETINGS.length) return stored;
  } catch {
    /* storage unavailable: fall through to a random pick */
  }
  const idx = randomIndex();
  try {
    sessionStorage.setItem(STORAGE_KEY, String(idx));
  } catch {
    /* ignore */
  }
  return idx;
}

// Call near the top of a component (before any early return). The lazy initializer runs once per mount.
export function useGreetingIndex() {
  const [index] = useState(readOrPickIndex);
  return index;
}

// Fills in {name}. Without a name, the "يا {name}" address is dropped instead of leaving a gap.
export function greetingText(index, firstName) {
  const phrase = MOTIVATIONAL_GREETINGS[index] ?? MOTIVATIONAL_GREETINGS[0];
  const name = (firstName ?? "").trim();
  if (!phrase.includes("{name}")) return phrase;
  return name
    ? phrase.replaceAll("{name}", name)
    : phrase.replace(/\s*يا\s*\{name\}/g, "").replaceAll("{name}", "");
}
