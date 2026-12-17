// src/pages/ExperimentPhotosynthesis.jsx
//
// The second live experiment: photosynthesis and light, Paper 6 style, one page, phone first.
//
// Rebuilt after the owner used the first version: the experiment teaches, it does not quiz. There
// is one screen, the bench is on it, and two sentences say what is being changed, what is being
// measured and why that is a fair test. He moves the lamp, runs the trial, watches the bubbles,
// and reads the counter by tapping the number he read rather than typing it. The table and the
// graph fill themselves, the plateau shows up in his own points, and the graph says what a level
// stretch means at the moment it appears. One question closes it, and it is the real paper's.
//
// The experiment is 0610/62 Oct/Nov 2020 Q2(b): an aquatic plant, a lamp at different distances,
// the bubbles of oxygen counted in three minutes, and the rate given per minute. The simulated
// readings are that paper's own table.
//
// Every number on this page is simulated, and says so.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import QuestionCard from "../components/QuestionCard";
import RateGraph from "../components/experiment/RateGraph";
import RateTable from "../components/experiment/RateTable";
import { ShowMeBar, ShowMeHowButton, useShowMeHow } from "../components/experiment/ShowMeHow";
import { BubbleCounter, PhotoBench } from "../components/experiment/PhotoBench";
import { ConstantsBar, SimulatedChip } from "../components/experiment/LabKit";
import { useAuth } from "../lib/auth";
import { PHOTOSYNTHESIS_LAB } from "../features/defs/photosynthesisLab";
import { useFeature } from "../lib/features";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";
import {
  COUNT_SECONDS,
  DISTANCES,
  PHOTO_CONSTANTS,
  PHOTO_EXPERIMENT,
  WHAT_YOU_DO,
  WHY_IT_IS_FAIR,
  enoughForQuestion,
  photoCounterChoices,
  photoCounterHint,
  photoPlateauLine,
  photoReadingFor,
  photoTableRows,
  plateauOf,
} from "../lib/photosynthesis";

const RUN_MS = 3200;

const primaryButton =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50";
const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-medium text-foreground transition hover:bg-muted";

const noop = () => {};

export default function ExperimentPhotosynthesis() {
  const { user } = useAuth();
  const [stage, setStage] = useState("bench");
  const [distance, setDistance] = useState(DISTANCES[0]);
  const [trials, setTrials] = useState([]);
  const [run, setRun] = useState(null);
  const [tapped, setTapped] = useState(null);
  const [bank, setBank] = useState(null);
  const [bankError, setBankError] = useState("");
  const [bankResult, setBankResult] = useState(null);
  const [draft, setDraft] = useState({});
  const trialId = useRef(0);

  const rows = useMemo(() => photoTableRows(trials), [trials]);
  const plateau = useMemo(() => plateauOf(trials), [trials]);
  const plateauLine = photoPlateauLine(plateau);
  const readyForQuestion = enoughForQuestion(trials);

  // The trial runs on screen in a few seconds; the reading is the count it really made.
  useEffect(() => {
    if (run?.stage !== "running") return undefined;
    const timer = setTimeout(() => {
      setRun((r) => (r && r.stage === "running" ? { ...r, stage: "counter" } : r));
    }, RUN_MS);
    return () => clearTimeout(timer);
  }, [run?.stage]);

  const startRun = useCallback(
    (atDistance = distance) => {
      const attempt = trials.filter((t) => t.distanceCm === atDistance).length + 1;
      const reading = photoReadingFor(atDistance, attempt);
      setTapped(null);
      setRun({ distanceCm: atDistance, attempt, bubbles: reading.bubbles, stage: "running" });
    },
    [distance, trials]
  );

  // Reading the counter is a tap. The right tap records the reading and the table and the graph
  // take it from there; a wrong tap says which digit was misread and offers the right one.
  const tapCount = useCallback(
    (value) => {
      if (!run || run.stage !== "counter") return;
      if (value !== run.bubbles) {
        setTapped({ value, hint: photoCounterHint(run.bubbles, value) });
        return;
      }
      trialId.current += 1;
      setTrials((list) => [
        ...list,
        {
          id: `t${trialId.current}`,
          distanceCm: run.distanceCm,
          attempt: run.attempt,
          bubbles: run.bubbles,
        },
      ]);
      setRun(null);
      setTapped(null);
    },
    [run]
  );

  // "Show me how" is optional, and it is the whole experiment in four lines: it moves the lamp,
  // runs a trial and taps the number the counter stopped on, so he can see the shape before he
  // takes over.
  const runRef = useRef(run);
  runRef.current = run;
  const showMe = useShowMeHow([
    {
      why: "Move the lamp close: at 80 cm the plant gets the most light, so the bubbles come fastest.",
      run: () => {
        setStage("bench");
        setDistance(DISTANCES[0]);
        setRun(null);
      },
    },
    {
      why: "Run the trial. The bubbles leave the plant for three minutes, and the counter counts every one.",
      run: () => startRun(DISTANCES[0]),
    },
    {
      why: "The counter stops on 312, so that is the number to tap. The table works the rate out for you.",
      run: () => {
        setTimeout(() => {
          const current = runRef.current;
          if (current?.stage === "counter") tapCount(current.bubbles);
        }, 2000);
      },
    },
    {
      why: "Move the lamp further and run it again: the rate stops rising close in, and that level stretch is the plateau.",
      run: () => {
        setDistance(DISTANCES[1]);
        setRun(null);
      },
    },
  ]);

  // The bank question is read from the same table the practice pages use, so the wording and the
  // accepted answers are Cambridge's, not ours.
  useEffect(() => {
    if (stage !== "question" || bank || bankError) return undefined;
    let alive = true;
    supabase
      .from("questions")
      .select("*")
      .eq("id", PHOTO_EXPERIMENT.bankQuestionId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setBankError(error.message);
        else if (!data) setBankError("The question bank did not return that question.");
        else setBank(data);
      });
    return () => {
      alive = false;
    };
  }, [stage, bank, bankError]);

  const running = run?.stage === "running";
  const counterUp = run?.stage === "counter";
  const options = counterUp ? photoCounterChoices(run.bubbles) : [];

  return (
    <div className="mx-auto w-full max-w-xl">
      <ShowMeBar
        running={showMe.running}
        index={showMe.index}
        total={showMe.total}
        why={showMe.current?.why}
        onStop={showMe.stop}
      />

      <ConstantsBar constants={PHOTO_CONSTANTS} />

      <header className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Virtual lab · Paper 6 skill
          </p>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight">Photosynthesis and light</h1>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <SimulatedChip />
        </div>
      </header>

      {stage === "bench" && (
        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-border/60 bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">The bench</h2>
              <SimulatedChip />
            </div>

            <div className="mt-2">
              <PhotoBench distanceCm={run?.distanceCm ?? distance} running={running} />
            </div>

            {/* The whole design of the experiment, said rather than asked. */}
            <p className="mt-2 text-[13px] leading-snug text-foreground">{WHAT_YOU_DO}</p>
            <p className="mt-1.5 text-[12px] leading-snug text-muted-foreground">{WHY_IT_IS_FAIR}</p>

            {!run && (
              <>
                <div className="mt-3 flex items-end justify-between">
                  <span className="text-[12px] font-medium">Distance of the lamp</span>
                  <span className="text-xl font-semibold tabular-nums">{distance} cm</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {DISTANCES.map((d) => {
                    const picked = d === distance;
                    const done = trials.some((t) => t.distanceCm === d);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={picked}
                        onClick={() => setDistance(d)}
                        className={cx(
                          "h-11 min-w-[62px] rounded-xl border px-3 text-sm font-semibold tabular-nums transition",
                          picked
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:border-primary/50",
                          !picked && done && "border-emerald-400/70 text-emerald-800"
                        )}
                      >
                        {d} cm
                      </button>
                    );
                  })}
                </div>
                <button type="button" className={cx(primaryButton, "mt-3")} onClick={() => startRun()}>
                  Run the trial at {distance} cm
                </button>
              </>
            )}

            {running && (
              <p className="mt-3 text-[12px] leading-snug text-muted-foreground">
                The plant is photosynthesising. Watch the bubbles leave it, and the counter counting
                them.
              </p>
            )}

            {counterUp && (
              <div className="mt-3 rounded-xl border border-border bg-muted/40 p-3">
                <BubbleCounter bubbles={run.bubbles} />
                <p className="mt-1 text-center text-[13px] font-medium">
                  The counter stopped. Which number did you read?
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {options.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => tapCount(value)}
                      className={cx(
                        "h-12 rounded-xl border text-base font-semibold tabular-nums transition",
                        tapped?.value === value
                          ? "border-amber-500 bg-amber-50 text-amber-900"
                          : "border-border bg-card text-foreground hover:border-primary/60"
                      )}
                    >
                      {value}
                    </button>
                  ))}
                </div>
                {tapped && (
                  <div className="mt-2 rounded-xl border border-amber-400/70 bg-amber-50 px-3 py-2">
                    <p className="text-[12px] leading-snug text-amber-900">{tapped.hint}</p>
                    <button
                      type="button"
                      onClick={() => tapCount(run.bubbles)}
                      className="mt-2 inline-flex h-10 items-center rounded-xl bg-amber-600 px-3 text-[13px] font-semibold text-white transition hover:opacity-90"
                    >
                      Tap {run.bubbles}
                    </button>
                  </div>
                )}
                <p className="mt-2 text-[11px] text-muted-foreground">Simulated reading.</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ShowMeHowButton onClick={showMe.start} />
            <p className="text-[11px] text-muted-foreground">Optional: watch it done once.</p>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Your results</h2>
              <SimulatedChip />
            </div>
            <RateTable
              rows={rows}
              pending={
                running
                  ? { distanceCm: run.distanceCm, text: "counting…" }
                  : counterUp
                    ? { distanceCm: run.distanceCm, text: "waiting for your reading" }
                    : null
              }
              excludeId={null}
              onExclude={noop}
              onRestore={noop}
            />
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold">Your graph</h2>
            <div className="rounded-xl border border-border bg-card p-2">
              <RateGraph rows={rows} plateau={plateau} />
            </div>
            {plateauLine && (
              <p className="mt-2 rounded-xl border border-emerald-300/70 bg-emerald-50 px-3 py-2 text-[12px] leading-snug text-emerald-900">
                {plateauLine}
              </p>
            )}
          </div>

          <button
            type="button"
            className={primaryButton}
            disabled={!readyForQuestion}
            onClick={() => setStage("question")}
          >
            One question from the paper
          </button>
          {!readyForQuestion && (
            <p className="-mt-2 text-center text-[11px] text-muted-foreground">
              Run {Math.max(0, 3 - trials.length)} more trial{3 - trials.length === 1 ? "" : "s"} and it opens.
            </p>
          )}
        </div>
      )}

      {stage === "question" && (
        <div className="mt-4 space-y-3">
          <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
            <p className="text-[12px] leading-snug">
              The same skill in Cambridge&apos;s words. This is a real Paper 6 question from the bank,{" "}
              {PHOTO_EXPERIMENT.bankQuestionCode}.
            </p>
          </div>
          {bankError && (
            <p className="rounded-xl border border-amber-400/70 bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
              The question did not load: {bankError}
            </p>
          )}
          {!bank && !bankError && <p className="text-[12px] text-muted-foreground">Loading the question…</p>}
          {bank && (
            <QuestionCard
              key={bank.id}
              question={bank}
              userId={user?.id ?? null}
              mode="tutor"
              draft={draft}
              onDraft={(patch) => setDraft((d) => ({ ...d, ...patch }))}
              bookmarked={false}
              onToggleBookmark={noop}
              onAnswered={(id, result) => setBankResult(result)}
              isLast
              onNext={noop}
            />
          )}

          {bankResult && (
            <div className="rounded-2xl border border-border/60 bg-card p-4">
              <p className="text-[13px] leading-snug text-muted-foreground">
                Your own table said the same thing: the count is not the rate, and dividing by three
                minutes is what turns bubbles into bubbles per minute.
              </p>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Every reading in this experiment was simulated, not measured in a lab.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to="/dashboard" className={quietButton}>
                  Back to the dashboard
                </Link>
                <button
                  type="button"
                  className={quietButton}
                  onClick={() => {
                    setStage("bench");
                    setTrials([]);
                    setRun(null);
                    setBankResult(null);
                    setDraft({});
                  }}
                >
                  Run it again
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// The page a student gets while the experiment is closed.
export function ExperimentClosed() {
  return (
    <div className="mx-auto w-full max-w-xl py-10">
      <div className="rounded-2xl border border-border/60 bg-card p-6 text-center">
        <h1 className="text-lg font-semibold">The virtual lab is not open yet</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The experiments are being checked by a teacher. Your practice pages are all still here.
        </p>
        <Link to="/dashboard" className={cx(quietButton, "mt-4")}>
          Back to the dashboard
        </Link>
      </div>
    </div>
  );
}

// The route's guard: Admin -> Switches decides who sees this lab. It starts at "On for you only",
// so a student only gets this page once the teacher has moved it to everyone.
export function ExperimentPhotosynthesisRoute() {
  const { profileLoading } = useAuth();
  const feature = useFeature(PHOTOSYNTHESIS_LAB.key);
  if (profileLoading || feature.loading) return null;
  if (!feature.visible) return <ExperimentClosed />;
  return <ExperimentPhotosynthesis />;
}
