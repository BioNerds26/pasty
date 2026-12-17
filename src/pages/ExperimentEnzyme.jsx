// src/pages/ExperimentEnzyme.jsx
//
// The first live experiment: enzymes and temperature, Paper 6 style, one page, phone first.
//
// Rebuilt after the owner used the first version: the experiment teaches, it does not quiz. There
// is one screen, the bench is on it, and two sentences say what is being changed, what is being
// measured and why that is a fair test. He sets the water bath, runs the trial, watches the iodine
// clear, and reads the stopwatch by tapping the time he sees rather than typing it. The table and
// the graph fill themselves, the peak shows up in his own points, and the graph says what the peak
// means at the moment it appears. One question closes it, and it is the real paper's.
//
// Every number on this page is simulated, and says so.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import QuestionCard from "../components/QuestionCard";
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
  thermometerChoices,
  thermometerHint,
} from "../lib/experiments";

const RUN_MS = 3200;
const NO_CHANGE_MS = 4600;

const primaryButton =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50";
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

  // The trial runs on screen in a few seconds; the reading is the time it really took.
  useEffect(() => {
    if (run?.stage !== "running") return undefined;
    const timer = setTimeout(() => {
      setRun((r) => (r && r.stage === "running" ? { ...r, stage: "stopwatch" } : r));
    }, run?.noChange ? NO_CHANGE_MS : RUN_MS);
    return () => clearTimeout(timer);
  }, [run?.stage, run?.noChange]);

  const startRun = useCallback(
    (atTemp = temp) => {
      const attempt = trials.filter((t) => t.tempC === atTemp).length + 1;
      const reading = readingFor(atTemp, attempt);
      setTapped(null);
      setRun({ tempC: atTemp, attempt, seconds: reading.seconds, noChange: reading.noChange, stage: "thermometer" });
    },
    [temp, trials]
  );

  // The thermometer is read by tapping too: the bath has to be at the temperature he set, and the
  // reading is the check on it.
  const tapThermometer = useCallback(
    (value) => {
      if (!run || run.stage !== "thermometer") return;
      if (value !== run.tempC) {
        setTapped({ value, hint: thermometerHint(run.tempC, value) });
        return;
      }
      setTapped(null);
      setRun({ ...run, stage: "running" });
    },
    [run]
  );

  // Reading the stopwatch is a tap. The right tap records the reading; a wrong tap says what the
  // display reads and offers the right number.
  const tapTime = useCallback(
    (value) => {
      if (!run || run.stage !== "stopwatch") return;
      if (value !== run.seconds) {
        setTapped({ value, hint: stopwatchHint(run.seconds, value) });
        return;
      }
      trialId.current += 1;
      setTrials((list) => [
        ...list,
        {
          id: `t${trialId.current}`,
          tempC: run.tempC,
          attempt: run.attempt,
          seconds: run.seconds,
          noChange: run.noChange,
        },
      ]);
      setRun(null);
      setTapped(null);
    },
    [run]
  );

  // "Show me how" is optional: it sets the bath, runs the trial and taps the time for him.
  const runRef = useRef(run);
  runRef.current = run;
  const showMe = useShowMeHow([
    {
      why: "Set the water bath to 40 °C: the amylase in the tube works fastest around body temperature.",
      run: () => {
        setStage("bench");
        setTemp(40);
        setRun(null);
      },
    },
    {
      why: "Run the trial and watch the iodine. The blue goes as the enzyme breaks the starch down.",
      run: () => startRun(40),
    },
    {
      why: "The stopwatch stopped at 41 seconds, so that is the number to tap. The table has it from there.",
      run: () => {
        setTimeout(() => {
          const current = runRef.current;
          if (current?.stage === "stopwatch") tapTime(current.seconds);
        }, 2000);
      },
    },
    {
      why: "Now try 60 °C: the iodine never clears, because heat above the optimum denatures the enzyme.",
      run: () => {
        setTemp(60);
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
  const stopwatchUp = run?.stage === "stopwatch";
  const tubeCleared = Boolean(run && !run.noChange && ["running", "stopwatch"].includes(run.stage));
  const thermometerUp = run?.stage === "thermometer";
  const options = stopwatchUp ? stopwatchChoices(run.seconds) : thermometerUp ? thermometerChoices(run.tempC) : [];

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

      <header className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Virtual lab · Paper 6 skill
          </p>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight">Enzyme and temperature</h1>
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

            <div className="mt-2 flex items-start gap-4">
              <IodineTube
                runKey={`${run?.tempC ?? 0}:${run?.attempt ?? 0}`}
                cleared={tubeCleared}
                ms={run?.noChange ? NO_CHANGE_MS : RUN_MS}
              />
              <div className="min-w-0 flex-1">
                <Thermometer valueC={run?.tempC ?? temp} />
              </div>
            </div>

            {/* The whole design of the experiment, said rather than asked. */}
            <p className="mt-2 text-[13px] leading-snug text-foreground">{WHAT_YOU_DO}</p>
            <p className="mt-1.5 text-[12px] leading-snug text-muted-foreground">{WHY_IT_IS_FAIR}</p>

            {!run && (
              <>
                <div className="mt-3 flex items-end justify-between">
                  <span className="text-[12px] font-medium">Water bath</span>
                  <span className="text-xl font-semibold tabular-nums">{temp} °C</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {TEMPERATURES.map((t) => {
                    const picked = t === temp;
                    const done = trials.some((tr) => tr.tempC === t);
                    return (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={picked}
                        onClick={() => setTemp(t)}
                        className={cx(
                          "h-11 min-w-[62px] rounded-xl border px-3 text-sm font-semibold tabular-nums transition",
                          picked
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:border-primary/50",
                          !picked && done && "border-emerald-400/70 text-emerald-800"
                        )}
                      >
                        {t} °C
                      </button>
                    );
                  })}
                </div>
                <button type="button" className={cx(primaryButton, "mt-3")} onClick={() => startRun()}>
                  Run the trial at {temp} °C
                </button>
              </>
            )}

            {thermometerUp && (
              <div className="mt-3 rounded-xl border border-border bg-muted/40 p-3">
                <p className="text-center text-[13px] font-medium">
                  The bath has to be at {run.tempC} °C. What does the thermometer read?
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {options.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => tapThermometer(value)}
                      className={cx(
                        "h-12 rounded-xl border text-base font-semibold tabular-nums transition",
                        tapped?.value === value
                          ? "border-amber-500 bg-amber-50 text-amber-900"
                          : "border-border bg-card text-foreground hover:border-primary/60"
                      )}
                    >
                      {value} °C
                    </button>
                  ))}
                </div>
                {tapped && (
                  <div className="mt-2 rounded-xl border border-amber-400/70 bg-amber-50 px-3 py-2">
                    <p className="text-[12px] leading-snug text-amber-900">{tapped.hint}</p>
                    <button
                      type="button"
                      onClick={() => tapThermometer(run.tempC)}
                      className="mt-2 inline-flex h-10 items-center rounded-xl bg-amber-600 px-3 text-[13px] font-semibold text-white transition hover:opacity-90"
                    >
                      Tap {run.tempC} °C
                    </button>
                  </div>
                )}
              </div>
            )}

            {running && (
              <p className="mt-3 text-[12px] leading-snug text-muted-foreground">
                {run.noChange
                  ? "The iodine is staying blue. Watch it, and the stopwatch."
                  : "The enzyme is breaking the starch down. Watch the colour go, and the stopwatch."}
              </p>
            )}

            {stopwatchUp && (
              <div className="mt-3 rounded-xl border border-border bg-muted/40 p-3">
                {run.noChange ? (
                  <div>
                    <p className="text-center text-2xl font-semibold">no change</p>
                    <p className="mt-1 text-center text-[12px] leading-snug text-muted-foreground">
                      The iodine stayed blue for {NO_CHANGE_SECONDS} seconds. At {run.tempC} °C the enzyme
                      has stopped working.
                    </p>
                    <button
                      type="button"
                      className={cx(primaryButton, "mt-2")}
                      onClick={() => {
                        trialId.current += 1;
                        setTrials((list) => [
                          ...list,
                          {
                            id: `t${trialId.current}`,
                            tempC: run.tempC,
                            attempt: run.attempt,
                            seconds: null,
                            noChange: true,
                          },
                        ]);
                        setRun(null);
                      }}
                    >
                      Record it as no change
                    </button>
                  </div>
                ) : (
                  <>
                    <Stopwatch seconds={run.seconds} />
                    <p className="mt-1 text-center text-[13px] font-medium">
                      The stopwatch stopped. Which time did you read?
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {options.map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => tapTime(value)}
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
                          onClick={() => tapTime(run.seconds)}
                          className="mt-2 inline-flex h-10 items-center rounded-xl bg-amber-600 px-3 text-[13px] font-semibold text-white transition hover:opacity-90"
                        >
                          Tap {run.seconds}
                        </button>
                      </div>
                    )}
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      Simulated reading. The stopwatch shows {stopwatchDisplay(run.seconds)}.
                    </p>
                  </>
                )}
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
            <ResultsTable
              rows={rows}
              pending={
                thermometerUp
                  ? { tempC: run.tempC, text: "setting the bath…" }
                  : running
                    ? { tempC: run.tempC, text: "running…" }
                  : stopwatchUp
                    ? { tempC: run.tempC, text: "waiting for your reading" }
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
                Your own graph said the same thing: one temperature gave the shortest time, and above
                it the enzyme stopped working altogether.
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
