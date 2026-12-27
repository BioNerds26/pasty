// src/pages/ExperimentEnzyme.jsx
//
// The enzyme experiment, rebuilt as one guided path. The owner's verdict on the last version was that
// nothing could go wrong, so nothing taught, and it felt silly to use.
//
// The rule the whole page rests on: in the lab the student recognises, in the exam question he
// produces. So every answer inside the lab is a tap on something he can see, never typing and never
// recall from nothing, and the one place difficulty belongs is the real Paper 6 question at the end.
//
// Four screens, one decision each:
//   1. The promise: what he will be able to do, what it is worth in the paper, one Start button.
//   2. Watch: twenty seconds, no taps. Dodo says one sentence at a time, tied to what is moving.
//   3. Do it with your hands: what to take to the bench, what to change and what to keep the same,
//      then run it. A wrong tap is explained and lets him try again; nothing here can be failed.
//   4. The exam question: the paper's own wording, the only screen with a keyboard.
// Plus one optional revision mode that puts the steps of the method in order.
//
// Every number on this page is simulated, and the page says so once.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Beaker,
  Check,
  Droplets,
  Flame,
  ListOrdered,
  Microscope,
  RotateCcw,
  TestTube,
  Timer,
} from "lucide-react";

import InTestingBadge from "../components/InTestingBadge";
import QuestionCard from "../components/QuestionCard";
import DenatureScene from "../components/experiment/DenatureScene";
import LabAnswerQuestion from "../components/experiment/LabAnswerQuestion";
import LabPrediction from "../components/experiment/LabPrediction";
import DodoSlot from "../components/experiment/DodoSlot";
import LabBenchBackdrop from "../components/experiment/LabBenchBackdrop";
import PointsGraph from "../components/experiment/PointsGraph";
import ResultsTable from "../components/experiment/ResultsTable";
import { IodineTube, LabHeader, Stopwatch, Thermometer } from "../components/experiment/LabKit";
import { useAuth } from "../lib/auth";
import { ENZYME_LAB } from "../features/defs/enzymeLab";
import { predictionFor, predictionLine } from "../lib/labPrediction";
import { explanationFor, scriptFor } from "../lib/labScript";
import { hasRunLab, markLabRun } from "../lib/labProgress";
import { useFeature } from "../lib/features";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";
import {
  CONSTANTS,
  EXPERIMENT,
  NO_CHANGE_SECONDS,
  TEMPERATURES,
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
const WATCH_MS = 6200;

const primaryButton =
  "tap inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";
const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-medium text-foreground transition hover:bg-muted";

const noop = () => {};

// What he can take to the bench. Four of these are the experiment; two are not, and each of those
// says why instead of just refusing.
const APPARATUS = [
  { id: "bath", label: "Water bath", Icon: Beaker, need: true },
  { id: "tube", label: "Test tube", Icon: TestTube, need: true },
  { id: "iodine", label: "Iodine", Icon: Droplets, need: true },
  { id: "stopwatch", label: "Stopwatch", Icon: Timer, need: true },
  {
    id: "bunsen",
    label: "Bunsen burner",
    Icon: Flame,
    need: false,
    why: "You do not need a Bunsen. The water bath holds the temperature steady, which a flame cannot.",
  },
  {
    id: "microscope",
    label: "Microscope",
    Icon: Microscope,
    need: false,
    why: "Nothing here needs a microscope. You are timing a colour change with your eyes, not looking at cells.",
  },
];

// The variables question from the paper, as two taps per row.
const VARIABLES = [
  { id: "temperature", label: "Temperature", change: true },
  {
    id: "ph",
    label: "pH",
    change: false,
    keep: "Keep the pH the same. If two things changed at once, you could not tell which one made the difference.",
  },
  {
    id: "starch",
    label: "Starch volume",
    change: false,
    keep: "Keep the starch volume the same. If two things changed at once, you could not tell which one made the difference.",
  },
  {
    id: "enzyme",
    label: "Enzyme concentration",
    change: false,
    keep: "Keep the enzyme concentration the same. If two things changed at once, you could not tell which one made the difference.",
  },
  { id: "time", label: "Time", change: false },
];

const WATCH = [
  {
    temp: 20,
    line: "The enzyme goes into the water bath, one temperature at a time.",
    cleared: false,
    denatured: false,
  },
  {
    temp: 40,
    line: "The iodine is what tells us the starch has gone: blue-black to colourless.",
    cleared: true,
    denatured: false,
  },
  {
    temp: 60,
    line: "Now look at 60. The active site changes shape, so the starch no longer fits it.",
    cleared: false,
    denatured: true,
  },
];

// The optional revision mode: the method, shuffled, tapped back into order.
const METHOD_STEPS = [
  { id: "bath", text: "Set the water bath to the temperature" },
  { id: "tube", text: "Put the starch and the enzyme into the tube" },
  { id: "iodine", text: "Add the iodine and start the stopwatch" },
  { id: "time", text: "Time how long the blue-black colour takes to go" },
  { id: "record", text: "Record the time, then repeat at another temperature" },
];
const METHOD_ORDER = ["iodine", "record", "bath", "time", "tube"];

// Short enough to stand beside each other on a 390 phone: the strip carries four names and the
// "Start again" button in one row, so a long label is a label the student never reads in full.
const STEP_LABELS = ["Promise", "Watch", "Do it", "Question"];

function stepIndex(step) {
  if (step === "promise") return 0;
  if (step === "watch" || step === "hook") return 1;
  if (step === "question") return 3;
  return 2;
}

// Dodo, one sentence at a time, only when there is something to notice. She is the teacher here, so
// she never speaks unless the student has just done something or something on screen has moved.
function Dodo({ line }) {
  if (!line) return null;
  return (
    <div className="flex items-end gap-2" role="status" aria-live="polite">
      <span className="mascot shrink-0" style={{ "--mascot-cell": "40px" }} aria-hidden="true">
        <span className="mascot__clip">
          <span className="mascot__rig">
            <span className="mascot__sprite" />
          </span>
        </span>
      </span>
      <p className="min-w-0 flex-1 rounded-2xl rounded-bl-sm border border-border/60 bg-card px-3 py-2 text-[13px] leading-relaxed text-foreground">
        {line}
      </p>
    </div>
  );
}

// Where he is, in four beats, so the path is visible from any screen. Every beat carries its name,
// not only the one he is standing on: a strip of bare numbers tells him nothing about where the
// path is going, and he asked for the names.
function Progress({ step, onRestart }) {
  const at = stepIndex(step);
  return (
    <div className="flex items-center justify-between gap-2">
      <ol className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden" aria-label="Progress">
        {STEP_LABELS.map((label, i) => (
          <li key={label} className="flex min-w-0 items-center gap-1">
            <span
              className={cx(
                "flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                i < at && "bg-emerald-500 text-white",
                i === at && "bg-primary text-primary-foreground",
                i > at && "border border-border bg-card text-muted-foreground"
              )}
              aria-current={i === at ? "step" : undefined}
            >
              {i < at ? <Check className="size-3" aria-hidden="true" /> : i + 1}
            </span>
            <span
              className={cx(
                "truncate",
                i === at ? "text-[11px] font-medium" : "text-[10px] text-muted-foreground"
              )}
            >
              {label}
            </span>
          </li>
        ))}
      </ol>
      {at > 0 && (
        <button
          type="button"
          onClick={onRestart}
          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
        >
          <RotateCcw className="size-3" aria-hidden="true" /> Start again
        </button>
      )}
    </div>
  );
}

export default function ExperimentEnzyme() {
  const { user } = useAuth();
  const [step, setStep] = useState("promise");
  // What he guessed before the bench. Kept for the results line and nothing else: the running lab
  // never asks whether it was right.
  const [predictionChoice, setPredictionChoice] = useState(null);
  const [line, setLine] = useState("");
  const [ordering, setOrdering] = useState(false);
  // The explanation film is the second slot. It exists after the first run and the student can put
  // it away with the same skip button the hook carries.
  const [explanationDismissed, setExplanationDismissed] = useState(false);
  // The hook stays reusable after the run: a student who wants it again should not have to restart
  // the experiment to get it.
  const [hookOpen, setHookOpen] = useState(false);

  // screen 2
  const [beat, setBeat] = useState(0);
  const [watching, setWatching] = useState(false);

  // screen 3
  const [picked, setPicked] = useState(() => new Set());
  const [placed, setPlaced] = useState({});
  const [temp, setTemp] = useState(40);
  const [trials, setTrials] = useState([]);
  const [run, setRun] = useState(null);
  const [tapped, setTapped] = useState(null);

  // screen 4
  const [bankResult, setBankResult] = useState(null);
  const [draft, setDraft] = useState({});

  // the optional ordering mode
  const [methodPicked, setMethodPicked] = useState([]);
  const [methodLine, setMethodLine] = useState("");

  const trialId = useRef(0);
  const rows = useMemo(() => tableRows(trials), [trials]);
  const optimum = useMemo(() => optimumOf(trials), [trials]);
  // The full script opens once he has run the bench at least once, on this device.
  const unlocked = hasRunLab(ENZYME_LAB.key) || rows.length > 0;
  useEffect(() => {
    if (rows.length > 0) markLabRun(ENZYME_LAB.key);
  }, [rows.length]);

  const peakLine = rows.length >= 3 ? optimumLine(optimum, trials) : "";
  const readyForQuestion = enoughForQuestion(trials);

  const record = useCallback((r) => {
    trialId.current += 1;
    setTrials((list) => [
      ...list,
      { id: `t${trialId.current}`, tempC: r.tempC, attempt: r.attempt, seconds: r.seconds, noChange: r.noChange },
    ]);
  }, []);

  // Screen 2 runs itself: three beats, no taps, and the words move with the bench.
  useEffect(() => {
    if (!watching) return undefined;
    const timer = setTimeout(() => {
      setBeat((b) => {
        if (b >= WATCH.length - 1) {
          setWatching(false);
          return b;
        }
        return b + 1;
      });
    }, WATCH_MS);
    return () => clearTimeout(timer);
  }, [watching, beat]);

  const startRun = useCallback(
    (atTemp) => {
      const attempt = trials.filter((t) => t.tempC === atTemp).length + 1;
      const reading = readingFor(atTemp, attempt);
      const firstReading = trials.length === 0;
      setTemp(atTemp);
      setTapped(null);
      setLine("");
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

  useEffect(() => {
    if (run?.stage !== "running") return undefined;
    const timer = setTimeout(() => {
      setRun((r) => {
        if (!r || r.stage !== "running") return r;
        if (r.noChange) return { ...r, stage: "denatured" };
        if (r.askReading) return { ...r, stage: "reading" };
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


  function restart() {
    setStep("promise");
    setLine("");
    setExplanationDismissed(false);
    setBeat(0);
    setWatching(false);
    setPicked(new Set());
    setPlaced({});
    setTrials([]);
    setRun(null);
    setTapped(null);
    setBankResult(null);
    setDraft({});
    setMethodPicked([]);
    setMethodLine("");
    setOrdering(false);
  }

  const needPicked = APPARATUS.filter((a) => a.need).every((a) => picked.has(a.id));
  const allPlaced = VARIABLES.every((v) => typeof placed[v.id] === "boolean");
  const placedRight = VARIABLES.every((v) => placed[v.id] === v.change);

  const running = run?.stage === "running";
  const reading = run?.stage === "reading";
  const denatured = run?.stage === "denatured";
  const tubeCleared = Boolean(run && !run.noChange && ["running", "reading", "recorded"].includes(run.stage));
  const options = reading ? stopwatchChoices(run.seconds) : [];

  // ---- the optional revision mode ------------------------------------------------------------
  if (ordering) {
    const nextStep = METHOD_ORDER[methodPicked.length];
    return (
      <div className="mx-auto w-full max-w-xl">
        <LabHeader title="Enzyme and temperature" constants={CONSTANTS} />
        <div className="mt-3 space-y-3">
          <div>
            <h2 className="text-base font-semibold">Put the method in order</h2>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              Five steps, in the order you would do them. Thirty seconds, no typing.
            </p>
          </div>

          <ol className="space-y-1.5">
            {METHOD_ORDER.map((id, i) => {
              const stepDef = METHOD_STEPS.find((s) => s.id === id);
              const at = methodPicked.indexOf(id);
              return (
                <li key={id}>
                  <button
                    type="button"
                    disabled={at >= 0}
                    onClick={() => {
                      if (id === nextStep) {
                        const done = [...methodPicked, id];
                        setMethodPicked(done);
                        setMethodLine(
                          done.length === METHOD_ORDER.length
                            ? "That is the method. Same order every time, at every temperature."
                            : ""
                        );
                      } else {
                        setMethodLine("Not this one yet. Go back to what you do first.");
                      }
                    }}
                    className={cx(
                      "flex w-full items-center gap-3 rounded-xl border p-3 text-left text-[13px] transition",
                      at >= 0
                        ? "border-emerald-400/70 bg-emerald-50 text-emerald-900"
                        : "border-border/60 bg-card hover:border-primary/60"
                    )}
                  >
                    <span
                      className={cx(
                        "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                        at >= 0 ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"
                      )}
                    >
                      {at >= 0 ? at + 1 : ""}
                    </span>
                    <span className="min-w-0 flex-1">{stepDef.text}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          <Dodo line={methodLine} />

          {methodPicked.length === METHOD_ORDER.length && (
            <button type="button" className={primaryButton} onClick={() => { setOrdering(false); setMethodPicked([]); setMethodLine(""); }}>
              Back to the lab <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          )}

          <button type="button" className={quietButton} onClick={() => { setOrdering(false); setMethodPicked([]); setMethodLine(""); }}>
            Leave this
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-xl">
      <LabHeader title="Enzyme and temperature" constants={CONSTANTS} />

      <div className="mt-3 space-y-3">
        <Progress step={step} onRestart={restart} />

        {/* 1. The promise ---------------------------------------------------------------------- */}
        {step === "promise" && (
          <div className="rounded-2xl border border-border/60 bg-card p-4">
            <h2 className="text-lg font-semibold leading-snug">
              Why the enzyme stops working at 60 °C
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
              By the end you can set up this experiment yourself and say what happens to the active
              site at 60 °C. It is the experiment Paper 6 question 1 is built on, worth about four
              marks.
            </p>
            <button
              type="button"
              className={cx(primaryButton, "mt-3")}
              onClick={() => setStep("predict")}
            >
              Start <ArrowRight className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={cx(quietButton, "mt-2 w-full")}
              onClick={() => { setOrdering(true); setMethodPicked([]); setMethodLine(""); }}
            >
              <ListOrdered className="size-4" aria-hidden="true" /> Quick revision: put the steps in order
            </button>
          </div>
        )}
        {step === "promise" && <LabBenchBackdrop labKey={ENZYME_LAB.key} className="mt-6" />}

        {/* 2. Watch ---------------------------------------------------------------------------- */}
        {/* 1b. The opening beat: one guess, fifteen seconds, not marked ------------------------ */}
        {step === "predict" && (
          <LabPrediction
            prediction={predictionFor(ENZYME_LAB.key)}
            onChoose={(choiceIndex) => {
              setPredictionChoice(choiceIndex);
              setStep("hook");
            }}
          />
        )}
        {step === "predict" && <LabBenchBackdrop labKey={ENZYME_LAB.key} className="mt-6" />}

        {/* 1c. Dodo's 80-second hook, or the script while the film is being made ----------------- */}
        {step === "hook" && (
          <DodoSlot
            script={scriptFor(ENZYME_LAB.key)}
            unlocked={unlocked}
            onContinue={() => {
              setStep("watch");
              setBeat(0);
              setWatching(true);
            }}
          />
        )}
        {step === "hook" && <LabBenchBackdrop labKey={ENZYME_LAB.key} className="mt-6" />}

        {step === "watch" && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-border/60 bg-card p-3">
              <div className="flex items-start gap-3">
                <IodineTube
                  runKey={`watch-${beat}`}
                  cleared={WATCH[beat].cleared}
                  ms={WATCH_MS}
                />
                <div className="min-w-0 flex-1">
                  <Thermometer valueC={WATCH[beat].temp} height={150} />
                </div>
              </div>
              <p className="mt-1 text-[12px] font-medium">The water bath is at {WATCH[beat].temp} °C.</p>
              {WATCH[beat].denatured && (
                <div className="mt-2 rounded-xl border border-rose-300/70 bg-rose-50 p-2">
                  <DenatureScene denatured />
                </div>
              )}
            </div>

            <Dodo line={WATCH[beat].line} />

            <div className="flex items-center gap-1.5" aria-hidden="true">
              {WATCH.map((w, i) => (
                <span
                  key={w.temp}
                  className={cx("h-1 flex-1 rounded-full", i <= beat ? "bg-primary" : "bg-border")}
                />
              ))}
            </div>

            <button type="button" className={primaryButton} onClick={() => setStep("apparatus")}>
              Got it <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* 3a. What will you take to the bench? ------------------------------------------------ */}
        {step === "apparatus" && (
          <div className="space-y-3">
            <div>
              <h2 className="text-base font-semibold">What will you take to the bench?</h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Tap what this experiment needs. Nothing here is a penalty: if it is not needed, you
                will be told why.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {APPARATUS.map(({ id, label, Icon, need, why }) => {
                const on = picked.has(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (need) {
                        setPicked((set) => new Set(set).add(id));
                        setLine("");
                      } else {
                        setLine(why);
                      }
                    }}
                    className={cx(
                      "flex min-h-16 items-center gap-2 rounded-xl border p-2.5 text-left text-[13px] font-medium transition",
                      on
                        ? "border-emerald-400/70 bg-emerald-50 text-emerald-900"
                        : "border-border/60 bg-card hover:border-primary/60"
                    )}
                  >
                    <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="min-w-0 flex-1">{label}</span>
                    {on && <Check className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            <Dodo line={line} />

            <button
              type="button"
              className={primaryButton}
              disabled={!needPicked}
              onClick={() => { setStep("variables"); setLine(""); }}
            >
              {needPicked ? "That is everything" : `Pick ${APPARATUS.filter((a) => a.need && !picked.has(a.id)).length} more`}
              {needPicked && <ArrowRight className="size-4" aria-hidden="true" />}
            </button>
          </div>
        )}

        {/* 3b. What will you change, and what will you keep the same? -------------------------- */}
        {step === "variables" && (
          <div className="space-y-3">
            <div>
              <h2 className="text-base font-semibold">What will you change, and what stays the same?</h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                This is the variables question from the paper, and it is a tap.
              </p>
            </div>

            <ul className="space-y-1.5">
              {VARIABLES.map((v) => {
                const choice = placed[v.id];
                const right = choice === v.change;
                return (
                  <li
                    key={v.id}
                    className={cx(
                      "flex items-center justify-between gap-2 rounded-xl border p-2",
                      typeof choice === "boolean" && right
                        ? "border-emerald-400/70 bg-emerald-50"
                        : "border-border/60 bg-card"
                    )}
                  >
                    <span className="min-w-0 flex-1 text-[13px] font-medium">{v.label}</span>
                    <span className="flex shrink-0 gap-1">
                      {[true, false].map((value) => (
                        <button
                          key={String(value)}
                          type="button"
                          onClick={() => {
                            if (value === v.change) {
                              setPlaced((p) => ({ ...p, [v.id]: value }));
                              setLine("");
                            } else {
                              setLine(
                                v.id === "time"
                                  ? "Time is what you measure, so it is not something you set."
                                  : v.keep
                              );
                            }
                          }}
                          className={cx(
                            "h-9 rounded-lg border px-2.5 text-[11px] font-semibold transition",
                            choice === value && value === v.change
                              ? "border-emerald-500 bg-emerald-500 text-white"
                              : "border-border bg-background text-foreground hover:border-primary/60"
                          )}
                        >
                          {value ? "I will change" : "Keep the same"}
                        </button>
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>

            <Dodo line={line} />

            <button
              type="button"
              className={primaryButton}
              disabled={!allPlaced || !placedRight}
              onClick={() => { setStep("run"); setLine(""); }}
            >
              {allPlaced && placedRight ? "Run it" : "Fill every row"}
              {allPlaced && placedRight && <ArrowRight className="size-4" aria-hidden="true" />}
            </button>
          </div>
        )}

        {/* 3c. Run it -------------------------------------------------------------------------- */}
        {step === "run" && (
          <div className="space-y-3">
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

              <p className="mt-1 text-[12px] font-medium">
                You are changing the temperature. Everything else you chose to keep the same is
                still the same.
              </p>

              {(!run || run?.stage === "recorded") && (
                <>
                  <p className="mt-2 text-[12px] font-medium">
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
                <p className="mt-2 text-[12px] text-muted-foreground">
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
                    Heat above the optimum changed the shape of the active site, so the starch no
                    longer fits it and is never broken down. The iodine stays blue however long you
                    wait.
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
                <p className="mt-2 text-[12px] font-medium text-emerald-700">
                  Recorded{run.noChange ? ": no change" : `: ${run.seconds} s`}. The table and the
                  graph have it.
                </p>
              )}
            </div>

            <Dodo
              line={
                denatured
                  ? "That is the one to remember: at 60 the shape has gone, so there is no time to record."
                  : run?.stage === "recorded" && trials.length === 1
                    ? "One reading is not a result. Try another temperature and watch what the time does."
                    : ""
              }
            />

            {trials.length > 0 && (
              <>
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
              </>
            )}

            {trials.length > 0 && !explanationDismissed && (
              <DodoSlot
                variant="explanation"
                ran={unlocked}
                script={explanationFor(ENZYME_LAB.key)}
                onContinue={() => setExplanationDismissed(true)}
              />
            )}

            {trials.length > 0 && (
              <>
                <button
                  type="button"
                  className={quietButton + " w-full"}
                  aria-expanded={hookOpen}
                  onClick={() => setHookOpen((open) => !open)}
                >
                  {hookOpen ? "Close the opening film" : "Watch the opening film again"}
                </button>
                {hookOpen && (
                  <DodoSlot
                    script={scriptFor(ENZYME_LAB.key)}
                    unlocked
                    continueLabel="Close the film"
                    onContinue={() => setHookOpen(false)}
                  />
                )}
              </>
            )}

            <button
              type="button"
              className={primaryButton}
              disabled={!readyForQuestion}
              onClick={() => setStep("question")}
            >
              One question from the paper <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* 4. The exam question ---------------------------------------------------------------- */}
        {step === "question" && (
          <div className="space-y-3">
            <LabAnswerQuestion
              anchor={EXPERIMENT.anchor}
              userId={user?.id ?? null}
              onMarked={setBankResult}
              draft={draft}
              onDraft={(patch) => setDraft((d) => ({ ...d, ...patch }))}
            />

            {bankResult && (
              <div className="rounded-2xl border border-border/60 bg-card p-4">
                {predictionLine(ENZYME_LAB.key, predictionChoice) && (
                  <p className="mb-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-[12px] leading-snug">
                    {predictionLine(ENZYME_LAB.key, predictionChoice)}
                  </p>
                )}
                <p className="text-[13px] leading-snug text-muted-foreground">
                  Your own graph said the same thing: one temperature gave the shortest time, and
                  above it the enzyme stopped working altogether.
                </p>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Every reading in this experiment was simulated, not measured in a lab.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to="/dashboard" className={quietButton}>
                    Back to the dashboard
                  </Link>
                  <button type="button" className={quietButton} onClick={restart}>
                    Run it again
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// The page a student gets while the experiment is closed. It says nothing about the lab itself,
// so nothing is promised before it is ready.
export function ExperimentClosed() {
  return (
    <div className="mx-auto w-full max-w-xl py-10">
      <div className="rounded-2xl border border-border/60 bg-card p-6 text-center">
        <InTestingBadge />
        <h1 className="mt-2 text-lg font-semibold">The virtual lab is not open yet</h1>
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
