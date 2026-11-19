import { useState } from "react";

// Dashboard greeting pool. "{name}" is replaced with the student's first name.
export const MOTIVATIONAL_GREETINGS = [
  "ربع ساعة تركيز تفرق معاك قدام.",
  "الحل هو اللي بيجيب الـ A*!",
  "الجو جو حل.. افتح شابتر وانطلق!",
  "الـ Mark Scheme في جيبك بالحل!",
  "فكك من الـ Overthinking وركز في السؤال!",
  "كل فكرة بتفهمها النهاردة درجة مضمونة!",
  "خطوة واحدة لقدام تفرق النهاردة!",
  "اغلط هنا براحتك عشان تقفل اللجنة!",
  "جرب واغلط لحد ما تقفل الـ Topic!",
  "هتحل كام سؤال النهاردة يا {name}؟",
  "رجوعك النهاردة إنجاز.. كمل السلسلة!",
  "هات مشروبك ويلا نروق على الـ Biology!",
  "طريق الـ A* بالحل.. وإنت ماشي صح!",
  "أحلى إحساس لما تلقط فكرة السؤال لوحدك!",
  "الـ A* بتقرب مع كل سؤال بتحله!",
  "أهلاً بالبطل! سكور النهاردة هيوصل لفين؟",
  "مفيش حاجة هتقف قدامك طول ما إنت مكمل!",
  "الـ Mark Scheme في ملعبك.. قفل التارجت!",
  "عاش يا {name}! مستواك في الطالع!",
  "بتبني الـ A* سؤال ورا سؤال.. استمر!",
  "وجودك النهاردة يثبت إنك ناوي على الـ A*!",
  "أقوى نسخة منك بتظهر وقت الجد!",
  "يوم جديد، تحدي جديد، خطوة للـ A*!",
  "كل إجابة صح بتثبت إنك جاهز للامتحان!",
  "ساعة جد تفرق في النتيجة.. يلا ننجز!",
  "فخورين بخطواتك هنا.. كمل بقوة!",
  "جاهز نقفل شابتر جديد؟",
  "الـ A* بتناديك.. يلا بينا!",
  "ورينا شطارتك النهاردة يا بطل!",
  "منور يا {name}.. جاهز للفرم؟",
  "يوم جديد، سكور أعلى!",
  "كمل السلسلة.. إنت ماشي صح!",
  "دوس بنزين.. الامتحان قرب!",
  "الـ Biology في جيبك النهاردة!",
  "عاش على الالتزام يا {name}!",
  "يلا نكسر رقمك القياسي!",
  "الطاقة عالية.. اختار الشابتر وانطلق!",
  "قدها وقدود يا {name}!",
  "خطوة كمان ناحية الـ A*!",
  "جاهز تتحدى نفسك النهاردة؟",
  "الـ Mark Scheme مستنيك!",
  "وقت الجد بدأ.. يلا نحل!",
  "أداء عالمي يا {name}.. كمل!",
  "أبطال الـ A* وصلوا!",
  "شوية تركيز ونقفل التارجت!",
  "كل سؤال بيفرق.. يلا نبدأ!",
  "حافظ على الـ Streak.. إنت قدها!",
  "جاهز لـ 10 أسئلة صح ورا بعض؟",
  "النهاردة يومك يا {name}!",
  "مفيش مستحيل.. ادخل وحل!",
  "ورينا أعلى سكور النهاردة!",
  "التارجت النهاردة: مفيش غلطات!",
  "سخن دماغك.. أول سؤال مستنيك!",
  "بطل من يومك يا {name}!",
  "يلا نخلص على الـ Past Papers!",
  "قربت توصل للقمة.. كمل!",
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
