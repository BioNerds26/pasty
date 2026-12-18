// Capture-only screens for the landing page stills.
//
// This module is compiled only in a capture build (`vite build --mode capture`); a production build never
// contains it. It mounts the real components - the real navbar, the real question card, the real AI result
// view - and hands them a fixture instead of a database row, so a still can be shot at 390 wide without
// signing in. The question text, options and mark scheme in fixtures.js are real rows from the question bank.
// The student in the fixture is a placeholder; nothing here is anybody's account.

import { useEffect, useMemo, useState } from "react";
import LeafCrossSection from "../../components/experiment/LeafCrossSection";
import { Sparkles } from "lucide-react";

import { GradeResult } from "../../components/AiGraderBox";
import MobileBottomNav from "../../components/MobileBottomNav";
import Navbar from "../../components/Navbar";
import QuestionCard from "../../components/QuestionCard";
import ExperimentEnzyme from "../ExperimentEnzyme";
import PracticeSession from "../PracticeSession";
import { AuthContext } from "../../lib/auth";
import { normalizeMatchingOptions } from "../../lib/matching";
import { normalizeTickTableOptions } from "../../lib/tickTable";
import { QUESTIONS } from "./fixtures";
import { supabase } from "../../lib/supabase";
import { FULLSTOP_ROWS } from "./fixtures-fullstop";
import { STEM_ROWS } from "./fixtures-stems";
import { MCQTABLE_ROWS } from "./fixtures-mcqtable";
import DenatureScene from "../../components/experiment/DenatureScene";
import ExperimentPhotosynthesis from "../ExperimentPhotosynthesis";
import FirstRunGuide from "../../components/experiment/FirstRunGuide";
import LimitingFactorScene from "../../components/experiment/LimitingFactorScene";
import Experiments from "../Experiments";
import { normalizeMediaList, RichStemText } from "../../components/QuestionMedia";


// A capture renders TODAY'S row, not a copy of an old one.
//
// A fixture is a snapshot, and a snapshot of a question is evidence about a file rather than about
// the site: a stem fixed in the database at 07:33 still showed its old text in a capture taken at
// 10:00, and that capture was nearly reported as a regression. So every screen below asks the live
// table for the row by its source code, and the page prints the row's own updated_at, so a
// screenshot carries the date of the data it shows. The fixture is only a fallback for the seconds
// before the fetch lands, and if it is used the stamp says so.
function useLiveRow(sourceCode, fallback) {
  const [row, setRow] = useState(fallback ?? null);
  const [stamp, setStamp] = useState({ live: false, updatedAt: null, error: "" });
  useEffect(() => {
    let alive = true;
    supabase
      .from("questions")
      .select("*")
      .eq("source_code", sourceCode)
      .eq("is_published", true)
      .limit(1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) return setStamp({ live: false, updatedAt: null, error: error.message });
        if (!data) return setStamp({ live: false, updatedAt: null, error: "not in the live table" });
        setRow(data);
        setStamp({ live: true, updatedAt: data.updated_at, error: "" });
      });
    return () => {
      alive = false;
    };
  }, [sourceCode]);
  return { row, stamp };
}

function LiveStamp({ sourceCode, stamp }) {
  return (
    <p className="mb-3 rounded-lg border border-amber-300/70 bg-amber-50 px-2.5 py-1.5 font-mono text-[10px] leading-snug text-amber-900">
      {sourceCode} · {stamp.live ? `live row, updated_at ${stamp.updatedAt}` : `FIXTURE FALLBACK${stamp.error ? ` (${stamp.error})` : ""}`}
    </p>
  );
}

function Live({ sourceCode, children }) {
  const fallback = Object.values(QUESTIONS).find((q) => q.source_code === sourceCode) ?? null;
  const { row, stamp } = useLiveRow(sourceCode, fallback);
  return (
    <div>
      <LiveStamp sourceCode={sourceCode} stamp={stamp} />
      {row ? children(row) : <p className="text-sm text-muted-foreground">Loading the live row…</p>}
    </div>
  );
}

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
  return (
    <Live sourceCode="0610_m22_32_q2_c">
      {(q) => <MarkingRow q={q} />}
    </Live>
  );
}

function MarkingRow({ q }) {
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
  return (
    <Live sourceCode="0610_s19_31_q2a">
      {(q) => <TickTableRow q={q} />}
    </Live>
  );
}

function TickTableRow({ q }) {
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
  return (
    <Live sourceCode="0610_m16_32_q1_all">
      {(q) => <MatchingRow q={q} />}
    </Live>
  );
}

function MatchingRow({ q }) {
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
  return (
    <Live sourceCode="0610_w24_22_q3">
      {(q) => <McqRow q={q} />}
    </Live>
  );
}

function McqRow({ q }) {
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

// No -mx-4 here: the app renders the lab inside main's px-4, and cancelling that padding made the
// capture narrower than the site, which is how a harness artifact got reported as a clipped button.
function Lab() {
  return <ExperimentEnzyme />;
}

// Fill the empty cells: every cell answered with its accepted answer except the last, which is wrong.
function Cells() {
  return (
    <Live sourceCode="0610_s21_31_q1">
      {(q) => <CellsRow q={q} />}
    </Live>
  );
}

function CellsRow({ q }) {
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

function Stems() {
  return (
    <div className="space-y-4">
      {STEM_ROWS.map((q) => (
        <div key={q.id} data-scan-row={q.source_code} style={{ width: 320 }}>
          <RichStemText
            text={q.stem}
            media={normalizeMediaList(q.stem_image_urls)}
            onSelectMedia={() => {}}
            className="text-base leading-relaxed"
          />
        </div>
      ))}
    </div>
  );
}

function FullStop() {
  const i = Number(new URLSearchParams(window.location.search).get("i") || 0);
  const q = FULLSTOP_ROWS[i] ?? FULLSTOP_ROWS[0];
  return <Card question={q} />;
}

function McqTable() {
  return (
    <Live sourceCode="0610_w21_21_q3">
      {(q) => <McqTableRow q={q} />}
    </Live>
  );
}

function McqTableRow({ q }) {
  const draft = useMemo(() => {
    const letters = ["A", "B", "C", "D"].filter((k) => Array.isArray(q.options?.[k]));
    const wrong = letters.find((l) => l !== q.correct_option) ?? letters[0];
    return { selected: wrong };
  }, [q]);
  return <Card question={q} draft={draft} />;
}

function ExamCells() {
  const q = QUESTIONS.cells;
  return (
    <div className="mx-auto max-w-lg">
      <QuestionCard question={q} mode="exam" draft={{}} onDraft={noop} onAnswered={noop} onNext={noop} />
    </div>
  );
}

function Session() {
  return (
    <PracticeSession />
  );
}

function Denature() {
  return (
    <div className="space-y-3">
      <div className="w-full rounded-xl border border-rose-300/70 bg-rose-50 p-2">
        <DenatureScene denatured />
      </div>
      <div className="w-full rounded-xl border border-border bg-card p-2">
        <DenatureScene denatured={false} />
      </div>
    </div>
  );
}

function PhotoLab() {
  return <ExperimentPhotosynthesis />;
}

function Guide() {
  return (
    <div className="space-y-3">
      <FirstRunGuide open onClose={noop} />
      <div className="rounded-xl border border-border bg-card p-2">
        <LimitingFactorScene limited />
      </div>
    </div>
  );
}

function Hub() {
  return <Experiments />;
}

// The two labs start at Admins only, so the hub is shown here as an admin sees it.
function HubAdmin() {
  return (
    <AuthContext.Provider value={{ ...AUTH, isAdmin: true, profile: { ...PROFILE, is_admin: true } }}>
      <Experiments />
    </AuthContext.Provider>
  );
}

function Leaf() {
  return (
    <div className="rounded-xl border border-border/60 bg-white p-2">
      <p className="text-[11px] leading-snug text-muted-foreground">
        What is doing the counting: the chloroplasts in the top layer of the leaf. The bubbles you
        counted are what comes out of the stoma at the bottom.
      </p>
      <LeafCrossSection className="mt-1" />
    </div>
  );
}

const SCREENS = { hub: Hub, hubadmin: HubAdmin, photolab: PhotoLab, guide: Guide, denature: Denature, session: Session, examcells: ExamCells, mcqtable: McqTable, stems: Stems, fullstop: FullStop, marking: Marking, tick: TickTable, match: Matching, mcq: Mcq, lab: Lab, cells: Cells, leaf: Leaf };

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
