// src/lib/copyClaims.js
//
// What Pasty can honestly say about video explanations, in one place.
//
// The old words promised a walkthrough on every question. They were on the landing page, in the
// welcome card, in the upgrade list and in the parent report, and none of it was true: a video is
// recorded on a small share of the bank (the audit lane counted 274 of 13,331 published rows, and
// 100 of the 1,312 rows a free student can read).
//
// Two facts decide the wording here:
//   - video: on selected questions, never "every". The copy says where one has been recorded.
//   - mark scheme: on every written question, and "where there is one" anywhere the sentence cannot
//     say "written" (reports and the planner talk about answers, not rows). My own check of the 1,000 published rows a signed-out
//     visitor can read found 297 written rows and 297 with a mark scheme, either as text or as
//     mark_scheme_points. Multiple-choice and table formats are marked by the app, so they carry no
//     scheme and the sentence is careful to say "written".
//
// tests/copyClaims.test.mjs holds that line: it fails if "every question", "every one" or "every
// missed" comes back into a string that mentions video.

export const VIDEO_SELECTED = "video explanation on selected questions";
export const SCHEME_EVERY = "the official mark scheme on every written question";

// Landing page
export const HERO_TITLE = "Master IGCSE Biology with Past Papers";
export const HERO_LINE = `Practise real exam questions by chapter or by paper, with ${SCHEME_EVERY} and a ${VIDEO_SELECTED}.`;
export const VIDEO_FEATURE_TITLE = "Video Explanations";
export const VIDEO_FEATURE_TEXT =
  "Stuck on a question? Where a video explanation has been recorded, watch it step by step right beside the diagram.";
export const VIDEO_PRO_ITEM = "Video explanations where recorded";
// The line a student reads right before paying, on the dashboard and on the profile card
export const UNLOCK_LINE =
  "Upgrade to unlock every chapter, all past papers and video explanations on selected questions.";

// Upgrade list and pricing
export const VIDEO_PLAN_ITEM = "Video explanations on selected questions";

// First-run welcome card
export const WELCOME_VIDEO_TEXT = `Practise real exam questions chapter by chapter, with ${SCHEME_EVERY}.`;

// Practice screen
export const PRACTICE_STYLE_VIDEO_NOTE =
  "Instant right or wrong feedback. The mark scheme for a written question unlocks as soon as you answer, and a video explanation appears where one has been recorded.";
export const SESSION_REVIEW_VIDEO_NOTE =
  "Go through the corrections, and watch the video explanation where one has been recorded.";

// Reports, for students and for parents
export const PARENT_VIDEO_NOTE =
  "The official mark scheme is shown for every written question your child missed, and a step-by-step video explanation where one has been recorded.";
export const REPORT_REVIEW_NOTE = "review each mistake against its mark scheme, where there is one";

// The Arabic side. The public parent report and the parent tip were written separately from the
// English, so they carried the same promise in Arabic: a video for any question answered wrong.
// Same rule here: video on selected questions, the mark scheme for the questions that were missed.
export const AR_VIDEO_PRO_ITEM = "شرح بالفيديو لأسئلة مختارة";
export const AR_PARENT_VIDEO_NOTE =
  "مارك سكيم الأسئلة المكتوبة اللي اتغلط فيها موجود، وشرح بالفيديو خطوة بخطوة لما يكون متسجل.";
export const AR_REVIEW_VIDEO_NOTE =
  "اقعدوا سوا وراجعوا الأسئلة المكتوبة اللي غلط فيها مع مارك سكيمها على Pasty، ولو فيه شرح بالفيديو للسؤال هتلاقوه. فهم الغلطة مرة واحدة أنفع من حل عشرة أسئلة تانية.";
export const AR_REVIEW_PHRASE = "تعالى نشوف الأسئلة المكتوبة اللي غلطت فيها ونفهمها سوا من المارك سكيم";
export const WEEKLY_VIDEO_NOTE = "Step-by-step video explanations are there for selected questions.";

// The revision planner, which told the student to watch a video for every wrong answer
export const PLANNER_REVIEW_STEP =
  "Review every wrong answer against its mark scheme, where there is one, and watch the video explanation where one has been recorded.";

// The card at the foot of the free practice results screen: the one a signed-out student reads after the five
// questions, right under the answers they just got. It may only promise what that screen has already shown
// them, so it says the right answer behind each miss (drawn there for every format), the mark scheme on
// written questions (scoped the way this file scopes it everywhere else), the free topics, and a study plan.
//
// It used to say "الشرح" for the middle clause. No rule catches that word: it is not a video claim in its own
// letters, but the old headline sold a walkthrough across the whole bank, so a student reads it as video, and
// a video exists on a small share of the questions. It is here, not inline in the page, so the next sweep
// sees it.
export const GUEST_RESULTS_SIGNUP_EN =
  "Register to unlock the other free topics, the right answer behind each miss, the mark scheme on written questions, and a study plan built around you.";
export const GUEST_RESULTS_SIGNUP_AR =
  "سجّل عشان تفتح باقي التوبيكس المجانية، والإجابة الصح ورا كل غلطة، ومارك سكيم الأسئلة المكتوبة، وخطة دراسة مناسبة ليك";

// A guest's answers move to their account when they register, except a typed equation: the answer
// is re-marked from the option they picked, and a typed equation has no option to re-mark, so it is
// left behind rather than saved as a zero. Saying nothing would look like the site lost their work.
export const GUEST_EQUATION_SIGNUP_AR =
  "إجابة المعادلة مش بتتنقل مع الحساب — اكتبها تاني بعد التسجيل وهنصححها لك على طول.";
export const GUEST_EQUATION_SIGNUP_EN =
  "Your typed equation does not carry over to the account. Write it again after you register and it is marked straight away.";
