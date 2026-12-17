// src/pages/ExperimentEnzyme.jsx
//
// The first live experiment: enzymes and temperature, Paper 6 style, one page, phone first.
//
// The shape the owner asked for: the experiment teaches, it does not quiz. One screen, the bench on
// it, two sentences saying what changes, what is measured and why that is a fair test. Tapping a
// temperature runs that trial, so one trial is one tap. The read-the-instrument question is asked
// once, on the first trial, because that skill is worth teaching once and not seven times. At 60 °C
// the tube stays blue and the bench shows the active site changing shape, so denaturation is
// something he watches. The table and the graph fill themselves, the graph says what the peak means
// in his own numbers, and one question closes it: the real paper's.
//
// Every number on this page is simulated, and the page says so once.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import QuestionCard from "../components/QuestionCard";
import DenatureScene from "../components/experiment/DenatureScene";
import PointsGraph from "../components/experiment/PointsGraph";
import ResultsTable from "../components/experiment/ResultsTable";
import { ShowMeBar, ShowMeHowButton, useShowMeHow } from "../components/experiment/ShowMeHow";
import { ConstantsBar, IodineTube, SimulatedChip, Stopwatch, Thermometer } from "../components/experiment/LabKit";
import { useAuth } from "../lib/auth";
import { ENZYME_LAB } from "../features/defs/enzymeLab";
import { useFeature } from "../lib/features";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";
import {
  CONSTANTS,
  EXPERIMENT,
  NO_CHANGE_SECONDS,
  TEMPERATURES,
  WHAT_YOU_DO,
  WHY_IT_IS_FAIR,
  enoughForQuestion,
  optimumLine,
  optimumOf,
  readingFor,
  stopwatchChoices,
  stopwatchDisplay,
  stopwatchHint,
  tableRows,
} from "../lib/experiments";

const RUN_MS = 2600;
const NO_CHANGE_MS = 3200;

const primaryButton =
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50";
const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-medium text-foreground transition hover:bg-muted";

const noop = () => {};

export default function ExperimentEnzyme() {
  const { user } = useAuth();
  const [stage, setStage] = useState("bench");
  const [temp, setTemp] = useState(40);
  const [trials, setTrials] = useState([]);
  const [run, setRun] = useState(null);
  const [tapped, setTapped] = useState(null);
  const [bank, setBank] = useState(null);
  const [bankError, setBankError] = useState("");
  const [bankResult, setBankResult] = useState(null);
  const [draft, setDraft] = useState({});
  const trialId = useRef(0);

  const rows = useMemo(() => tableRows(trials), [trials]);
  const optimum = useMemo(() => optimumOf(trials), [trials]);
  const peakLine = rows.length >= 3 ? optimumLine(optimum, trials) : "";
  const readyForQuestion = enoughForQuestion(trials);

  const record = useCallback((bubblesOfRun) => {
    trialId.current += 1;
    setTrials((list) => [
      ...list,
      {
        id: `t${trialId.current}`,
        tempC: bubblesOfRun.tempC,
        attempt: bubblesOfRun.attempt,
        seconds: bubblesOfRun.seconds,
        noChange: bubblesOfRun.noChange,
      },
    ]);
  }, []);

  // One tap on a temperature runs that trial. The read-the-instrument question comes once, on the
  // very first reading; every trial after that records itself, because the skill has been taught.
  const startRun = useCallback(
    (atTemp) => {
      const attempt = trials.filter((t) => t.tempC === atTemp).length + 1;
      const reading = readingFor(atTemp, attempt);
      const firstReading = trials.length === 0;
      setTemp(atTemp);
      setTapped(null);
      setRun({
        tempC: atTemp,
        attempt,
        seconds: reading.seconds,
        noChange: reading.noChange,
        stage: "running",
        askReading: firstReading && !reading.noChange,
      });
    },
    [trials]
  );

  // The trial runs on screen in a few seconds; the reading is the time it really took.
  useEffect(() => {
    if (run?.stage !== "running") return undefined;
    const timer = setTimeout(() => {
      setRun((r) => {
        if (!r || r.stage !== "running") return r;
        if (r.noChange) return { ...r, stage: "denatured" };
        if (r.askReading) return { ...r, stage: "reading" };
        // every later trial records itself
        record(r);
        return { ...r, stage: "recorded" };
      });
    }, run?.noChange ? NO_CHANGE_MS : RUN_MS);
    return () => clearTimeout(timer);
  }, [run?.stage, run?.noChange, record]);

  const tapTime = useCallback(
    (value) => {
      if (!run || run.stage !== "reading") return;
      if (value !== run.seconds) {
        setTapped({ value, hint: stopwatchHint(run.seconds, value) });
        return;
      }
      record(run);
      setTapped(null);
      setRun({ ...run, stage: "recorded" });
    },
    [run, record]
  );

  // "Show me how" is optional: it runs the first trial and reads the stopwatch for him.
  const runRef = useRef(run);
  runRef.current = run;
  const showMe = useShowMeHow([
    {
      why: "Tap 40 °C. That is one tap: the trial starts, and the tube and the stopwatch do the rest.",
      run: () => {
        setStage("bench");
        startRun(40);
      },
    },
    {
      why: "The stopwatch stopped at 41 seconds, so that is the number to tap. After this the readings record themselves.",
      run: () => {
        setTimeout(() => {
          const current = runRef.current;
          if (current?.stage === "reading") tapTime(current.seconds);
        }, 2600);
      },
    },
    {
      why: "Now tap 60 °C. The tube stays blue and the active site changes shape: the enzyme is denatured.",
      run: () => {
        setStage("bench");
        setRun(null);
        setTimeout(() => startRun(60), 300);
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
      .eq("id", EXPERIMENT.bankQuestionId)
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
  const reading = run?.stage === "reading";
  const denatured = run?.stage === "denatured";
  const tubeCleared = Boolean(run && !run.noChange && ["running", "reading", "recorded"].includes(run.stage));
  const options = reading ? stopwatchChoices(run.seconds) : [];

  return (
    <div className="mx-auto w-full max-w-xl">
      <ShowMeBar
        running={showMe.running}
        index={showMe.index}
        total={showMe.total}
        why={showMe.current?.why}
        onStop={showMe.stop}
      />

      <ConstantsBar constants={CONSTANTS} />

      <header className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Virtual lab · Paper 6 skill
          </p>
          <h1 className="mt-0.5 text-lg font-semibold leading-tight tracking-tight">Enzyme and temperature</h1>
        </div>
        <SimulatedChip className="mt-1 shrink-0" />
      </header>

      {stage === "bench" && (
        <div className="mt-3 space-y-3">
          <div className="rounded-2xl border border-border/60 bg-card p-3">
            <div className="flex items-start gap-3">
              <IodineTube
                runKey={`${run?.tempC ?? 0}:${run?.attempt ?? 0}`}
                cleared={tubeCleared}
                ms={run?.noChange ? NO_CHANGE_MS : RUN_MS}
              />
              <div className="min-w-0 flex-1">
                <Thermometer valueC={run?.tempC ?? temp} height={150} />
              </div>
            </div>

            <p className="mt-1.5 text-[12px] leading-snug text-foreground">{WHAT_YOU_DO}</p>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{WHY_IT_IS_FAIR}</p>

            {(!run || run?.stage === "recorded") && (
              <>
                <p className="mt-2.5 text-[12px] font-medium">
                  Tap a temperature to run that trial. The bath is at {temp} °C.
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {TEMPERATURES.map((t) => {
                    const done = trials.some((tr) => tr.tempC === t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => startRun(t)}
                        className={cx(
                          "h-10 min-w-[58px] rounded-xl border px-2 text-sm font-semibold tabular-nums transition",
                          t === temp
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:border-primary/60",
                          t !== temp && done && "border-emerald-400/70 text-emerald-800"
                        )}
                      >
                        {t} °C
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {running && (
              <p className="mt-2 text-[12px] leading-snug text-muted-foreground">
                {run.noChange
                  ? "The iodine is staying blue. Watch the tube and the active site."
                  : "The enzyme is breaking the starch down. Watch the colour go."}
              </p>
            )}

            {reading && (
              <div className="mt-2 rounded-xl border border-border bg-muted/40 p-2.5">
                <Stopwatch seconds={run.seconds} size={190} />
                <p className="mt-1 text-center text-[12px] font-medium">Which time did you read?</p>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {options.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => tapTime(value)}
                      className={cx(
                        "h-11 rounded-xl border text-base font-semibold tabular-nums transition",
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
                  <div className="mt-1.5 rounded-xl border border-amber-400/70 bg-amber-50 px-2.5 py-2">
                    <p className="text-[12px] leading-snug text-amber-900">{tapped.hint}</p>
                    <button
                      type="button"
                      onClick={() => tapTime(run.seconds)}
                      className="mt-1.5 inline-flex h-9 items-center rounded-lg bg-amber-600 px-3 text-[13px] font-semibold text-white"
                    >
                      Tap {run.seconds}
                    </button>
                  </div>
                )}
                <p className="mt-1 text-[10px] text-muted-foreground">
                  The stopwatch shows {stopwatchDisplay(run.seconds)}.
                </p>
              </div>
            )}

            {denatured && (
              <div className="mt-2 rounded-xl border border-rose-300/70 bg-rose-50 p-2.5">
                <p className="text-[12px] font-semibold text-rose-900">
                  No change at {run.tempC} °C, after {NO_CHANGE_SECONDS} seconds
                </p>
                <div className="mt-1">
                  <DenatureScene denatured />
                </div>
                <p className="text-[11px] leading-snug text-rose-900">
                  Heat above the optimum changed the shape of the active site, so the starch no longer
                  fits it and is never broken down. The iodine stays blue however long you wait.
                </p>
                <button
                  type="button"
                  className={cx(primaryButton, "mt-2")}
                  onClick={() => {
                    record(run);
                    setRun({ ...run, stage: "recorded" });
                  }}
                >
                  Record it and carry on
                </button>
              </div>
            )}

            {run?.stage === "recorded" && (
              <div className="mt-2">
                <p className="text-[12px] font-medium text-emerald-700">
                  Recorded{run.noChange ? ": no change" : `: ${run.seconds} s`}. The table and the graph
                  have it.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ShowMeHowButton onClick={showMe.start} />
            <p className="text-[11px] text-muted-foreground">Optional: watch it done once.</p>
          </div>

          <div>
            <h2 className="mb-1.5 text-sm font-semibold">Your results</h2>
            <ResultsTable
              rows={rows}
              pending={running ? { tempC: run.tempC, text: "running…" } : null}
              excludeId={null}
              onExclude={noop}
              onRestore={noop}
            />
          </div>

          <div>
            <h2 className="mb-1.5 text-sm font-semibold">Your graph</h2>
            <div className="rounded-xl border border-border bg-card p-2">
              <PointsGraph rows={rows} />
            </div>
            {peakLine && (
              <p className="mt-2 rounded-xl border border-emerald-300/70 bg-emerald-50 px-3 py-2 text-[12px] leading-snug text-emerald-900">
                {peakLine}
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
        </div>
      )}

      {stage === "question" && (
        <div className="mt-3 space-y-3">
          <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
            <p className="text-[12px] leading-snug">
              The same skill in Cambridge&apos;s words. This is a real Paper 6 question from the bank,{" "}
              {EXPERIMENT.bankQuestionCode}.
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
                Your own graph said the same thing: one temperature gave the shortest time, and above it
                the enzyme stopped working altogether.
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

// The page a student gets while the experiment is closed. It says nothing about the lab itself,
// so nothing is promised before it is ready.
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

// The route's guard: Admin -> Switches decides who sees the lab. Anything new there starts at
// "On for you only", so a student only gets this page once the teacher has moved it to everyone.
export function ExperimentEnzymeRoute() {
  const { profileLoading } = useAuth();
  const feature = useFeature(ENZYME_LAB.key);
  if (profileLoading || feature.loading) return null;
  if (!feature.visible) return <ExperimentClosed />;
  return <ExperimentEnzyme />;
}
