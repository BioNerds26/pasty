// Capture-only screens for the landing page stills.
//
// This module is compiled only in a capture build (`vite build --mode capture`); a production build never
// contains it. It mounts the real components - the real navbar, the real question card, the real AI result
// view - and hands them a fixture instead of a database row, so a still can be shot at 390 wide without
// signing in. The question text, options and mark scheme in fixtures.js are real rows from the question bank.
// The student in the fixture is a placeholder; nothing here is anybody's account.

import { useMemo } from "react";
import { Sparkles } from "lucide-react";

import { GradeResult } from "../../components/AiGraderBox";
import MobileBottomNav from "../../components/MobileBottomNav";
import Navbar from "../../components/Navbar";
import QuestionCard from "../../components/QuestionCard";
import ExperimentEnzyme from "../ExperimentEnzyme";
import { AuthContext } from "../../lib/auth";
import { normalizeMatchingOptions } from "../../lib/matching";
import { normalizeTickTableOptions } from "../../lib/tickTable";
import { QUESTIONS } from "./fixtures";

const USER = { id: "00000000-0000-0000-0000-000000000000", email: "fixture@example.invalid" };
const PROFILE = {
  id: USER.id,
  full_name: "Sam Student",
  username: "sam.student",
  school_year: "Year 11",
  board: "cambridge_0610",
  is_admin: false,
  subscription_tier: "free",
  has_completed_challenge: true,
  onboarding_done: true,
};
const AUTH = {
  session: null,
  user: USER,
  profile: PROFILE,
  isAdmin: false,
  isPro: false,
  plan: { state: "free", active: false, expires: null },
  isExpired: false,
  board: "cambridge_0610",
  loading: false,
  profileState: "ready",
  profileLoading: false,
  retryProfile: () => {},
  guestSettled: true,
  answersVersion: 0,
  signOut: async () => {},
  patchProfile: () => {},
};

const noop = () => {};

/* The written answer the fixture student typed, and the marking that comes back. The scheme points are the
   question's own; the student's answer misses both of them. */
const WRITTEN_ANSWER = "eating and breathing";
const WRITTEN_RESULT = {
  awarded_marks: 0,
  max_marks: 2,
  confidence: "high",
  matched_points: [],
  missing_points: [
    { point: "movement", keywords: ["movement", "move"] },
    { point: "respiration", keywords: ["respiration", "breathe"] },
  ],
  advice_ar: "الإجابة دي مش من المارك سكيم. اكتب نقطتين من اللي مكتوبين في المارك سكيم.",
  advice_en: "Neither point is on the mark scheme. Answer with two of the points listed there.",
};

function Marking() {
  const q = QUESTIONS.written;
  return (
    <div className="mx-auto max-w-lg">
      <section dir="rtl" lang="ar" className="rounded-xl border border-border/60 bg-card p-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="size-4 text-primary" /> التصحيح بـ pasty ai
        </div>
        <div className="mt-3">
          <GradeResult result={WRITTEN_RESULT} answer={WRITTEN_ANSWER} />
        </div>
      </section>
      <div className="mt-4">
        <QuestionCard
          question={q}
          mode="review"
          draft={{ text: WRITTEN_ANSWER, selfMarks: 0 }}
          onDraft={noop}
          onAnswered={noop}
          onNext={noop}
        />
      </div>
    </div>
  );
}

function Card({ question, draft }) {
  return (
    <div className="mx-auto max-w-lg">
      <QuestionCard question={question} mode="review" draft={draft} onDraft={noop} onAnswered={noop} onNext={noop} />
    </div>
  );
}

// Two of the three rows right, the third ticked in the wrong column.
function TickTable() {
  const q = QUESTIONS.tick;
  const draft = useMemo(() => {
    const { rows, columns } = normalizeTickTableOptions(q.options);
    const selection = {};
    rows.forEach((row, i) => {
      const right = row.correct?.[0];
      selection[row.id] = i === rows.length - 1 ? [right === 0 ? Math.min(1, columns.length - 1) : 0] : [right];
    });
    return { tickTableSelected: selection };
  }, [q]);
  return <Card question={q} draft={draft} />;
}

// One pair wrong: the first pair points at the other right-hand box.
function Matching() {
  const q = QUESTIONS.match;
  const draft = useMemo(() => {
    const { correctPairs } = normalizeMatchingOptions(q.options);
    const pairs = correctPairs.map((p) => [...p]);
    if (pairs.length > 1) {
      const a = pairs[0];
      const b = pairs[1];
      const tmp = a[1];
      a[1] = b[1];
      b[1] = tmp;
    }
    return { matchingPairs: pairs };
  }, [q]);
  return <Card question={q} draft={draft} />;
}

// A wrong option picked on the multiple-choice table.
function Mcq() {
  const q = QUESTIONS.mcq;
  const draft = useMemo(() => {
    const raw = q.options || {};
    const letters = Array.isArray(raw)
      ? raw.map((o) => (typeof o === "string" ? o : o?.key)).filter((k) => /^[A-Z]$/.test(k))
      : Object.keys(raw).filter((k) => /^[A-Z]$/.test(k));
    const wrong = letters.find((l) => l !== q.correct_option) ?? letters[0];
    return { selected: wrong };
  }, [q]);
  return <Card question={q} draft={draft} />;
}

function Lab() {
  return (
    <div className="-mx-4">
      <ExperimentEnzyme />
    </div>
  );
}

// Fill the empty cells: every cell answered with its accepted answer except the last, which is wrong.
function Cells() {
  const q = QUESTIONS.cells;
  const draft = useMemo(() => {
    const rows = q.options?.rows ?? [];
    const answers = {};
    const cells = [];
    rows.forEach((r) => (r.cells ?? []).forEach((c) => c.kind !== "given" && cells.push(c)));
    cells.forEach((c, i) => {
      answers[c.id] = i === cells.length - 1 ? "not this" : String(c.accepted?.[0] ?? "");
    });
    return { completeTableAnswers: answers };
  }, [q]);
  return <Card question={q} draft={draft} />;
}

const SCREENS = { marking: Marking, tick: TickTable, match: Matching, mcq: Mcq, lab: Lab, cells: Cells };

export default function CapturePage({ name }) {
  const Screen = SCREENS[name];
  return (
    <AuthContext.Provider value={AUTH}>
      <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-clip bg-background">
        <Navbar />
        <main className="flex-1 px-4 pb-24 pt-6">
          {Screen ? <Screen /> : <p className="text-sm text-muted-foreground">Unknown capture screen: {name}</p>}
        </main>
        <MobileBottomNav />
      </div>
    </AuthContext.Provider>
  );
}
