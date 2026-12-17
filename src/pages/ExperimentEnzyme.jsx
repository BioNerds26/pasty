// src/pages/ExperimentEnzyme.jsx
//
// The first live experiment: enzymes and temperature, Paper 6 style, one page, phone first.
//
// The flow is the one in the concept video: choose what changes, what is measured and what is
// held constant; run trials on a bench that can only change temperature; read an instrument
// yourself; repeat, meet a reading that does not fit, exclude it and take the mean again; the
// table and the graph build from your own readings; then two questions, one on your own data and
// one real Paper 6 question from the bank.
//
// Rebuilt after the first student to open it could not tell what he was meant to do: the three
// steps are named and always on screen, the guide shows what each step produces, an unfair plan is
// caught while he is choosing rather than after he runs, a result that cannot be recorded is amber
// and says one sentence, and every step can be walked back.
//
// Every number on this page is simulated, and says so.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { HelpCircle } from "lucide-react";

import QuestionCard from "../components/QuestionCard";
import FirstRunGuide from "../components/experiment/FirstRunGuide";
import PointsGraph from "../components/experiment/PointsGraph";
import ResultsTable from "../components/experiment/ResultsTable";
import Stepper from "../components/experiment/Stepper";
import { ShowMeBar, ShowMeHowButton, useShowMeHow } from "../components/experiment/ShowMeHow";
import {
  ConstantRow,
  ConstantsBar,
  IodineTube,
  SimulatedChip,
  Stopwatch,
  Thermometer,
  VariableCard,
} from "../components/experiment/LabKit";
import { useAuth } from "../lib/auth";
import { useFeature } from "../lib/features";
import { guideSeen, markGuideSeen } from "../lib/labGuide";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";
import {
  DEPENDENT_CHOICES,
  EXPERIMENT,
  TEMPERATURES,
  VARIABLES,
  anomalyAt,
  canFinish,
  holdEverythingElse,
  instrumentFor,
  nextTask,
  optimumOf,
  planProblems,
  planTempsProblem,
  readingFor,
  readingHint,
  readingIsRight,
  shortReason,
  fixLabel,
  stillChanging,
  tableRows,
} from "../lib/experiments";

const RUN_MS = 3200;
const NO_CHANGE_MS = 4600;

const primaryButton =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50";
const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-medium text-foreground transition hover:bg-muted";

const noop = () => {};

// A sentence under a choice saying why that choice is the right one: the step teaches, it does not
// just accept an answer.
function WhyLine({ children }) {
  return (
    <p className="mt-2 rounded-xl border border-emerald-300/70 bg-emerald-50 px-3 py-2 text-[12px] leading-snug text-emerald-900">
      <span className="font-semibold">Why this is right: </span>
      {children}
    </p>
  );
}

// The same shape for a choice that is not right, with the reason and nothing that feels like a
// telling-off.
function NotQuiteLine({ children }) {
  return (
    <div className="mt-2 rounded-xl border border-amber-400/70 bg-amber-50 px-3 py-2 text-[12px] leading-snug text-amber-900">
      {children}
    </div>
  );
}

// What iodine can and cannot tell you. This is the sentence that replaces the dead end: the bench
// refused his plan and said nothing about why, so he thought he had done it right.
const IODINE_EXPLANATION =
  "Iodine only tells you whether starch is there or gone, not how much: blue-black, or colourless. The one thing it can give you here is the time until the colour goes; measuring a concentration needs a colorimeter, or Benedict's solution with a calibration curve.";

// A result that cannot be recorded. The headline stays calm and the fix is one tap, but the panel
// also says why the choice was wrong, because "not recorded" on its own teaches nothing.
function NotRecordedPanel({ problems = [], plan = {}, onFix }) {
  const first = problems[0];
  if (!first) return null;
  const explain =
    first.code === "wrong-dependent" || first.code === "dependent-constant" ? IODINE_EXPLANATION : null;
  return (
    <div className="mt-3 rounded-xl border border-amber-400/70 bg-amber-50 p-3">
      <p className="text-[13px] font-semibold text-amber-900">This result can&apos;t be recorded yet</p>
      <p className="mt-1 text-[12px] leading-snug text-amber-900">{shortReason(problems, plan)}</p>
      {explain && <p className="mt-1.5 text-[12px] leading-snug text-amber-900">{explain}</p>}
      {onFix && (
        <button
          type="button"
          onClick={onFix}
          className="mt-2 inline-flex h-11 items-center rounded-xl bg-amber-600 px-4 text-[13px] font-semibold text-white transition hover:opacity-90"
        >
          {fixLabel(problems)}
        </button>
      )}
      <p className="mt-1.5 text-[11px] leading-snug text-amber-800">
        Nothing you already recorded is lost, and you can walk back to any step.
      </p>
    </div>
  );
}

function Step({ label, children }) {
  return (
    <section className="rounded-2xl border border-border/60 bg-card p-4">
      <h2 className="text-sm font-semibold">{label}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export default function ExperimentEnzyme() {
  const { user } = useAuth();
  const [showGuide, setShowGuide] = useState(false);
  const [guideIsFirstRun, setGuideIsFirstRun] = useState(false);
  const [stage, setStage] = useState("design");
  const [designStep, setDesignStep] = useState(0);
  const [plan, setPlan] = useState({ independent: "", dependent: "", constant: [], temps: [] });
  const [temp, setTemp] = useState(40);
  const [trials, setTrials] = useState([]);
  const [run, setRun] = useState(null);
  const [typed, setTyped] = useState("");
  const [notice, setNotice] = useState("");
  const [exitStep, setExitStep] = useState(0);
  const [ownAnswer, setOwnAnswer] = useState(null);
  const [bank, setBank] = useState(null);
  const [bankError, setBankError] = useState("");
  const [bankResult, setBankResult] = useState(null);
  const [draft, setDraft] = useState({});
  const trialId = useRef(0);

  const rows = useMemo(() => tableRows(trials), [trials]);
  const anomaly = useMemo(() => anomalyAt(trials), [trials]);
  const changing = useMemo(() => stillChanging(plan), [plan]);
  const optimum = useMemo(() => optimumOf(trials), [trials]);
  const recordedTemps = useMemo(() => [...new Set(trials.map((t) => t.tempC))].sort((a, b) => a - b), [trials]);
  const tempsProblem = planTempsProblem(plan.temps);
  // Ready means: the one thing you change is the one thing this bench can change, you measure the
  // thing it can measure, and your temperatures cover the range. Fair means nothing else changes.
  const planIsReady =
    plan.independent === "temperature" && plan.dependent === "time" && !tempsProblem;
  const planIsFair = planIsReady && changing.length === 0;
  // The plan the bench will run: the temperatures he chose, in order.
  const plannedTemps = plan.temps.length ? [...plan.temps].sort((a, b) => a - b) : TEMPERATURES;

  // The guide is a first-run thing: shown once per student on this device, replayable from ?.
  useEffect(() => {
    if (!guideSeen(user?.id)) {
      setGuideIsFirstRun(true);
      setShowGuide(true);
    }
  }, [user?.id]);

  const closeGuide = () => {
    if (guideIsFirstRun) markGuideSeen(user?.id);
    setShowGuide(false);
  };

  // The trial runs on screen in a few seconds; the reading is the time it really took.
  useEffect(() => {
    if (run?.stage !== "running") return;
    const ms = run.noChange ? NO_CHANGE_MS : RUN_MS;
    const timer = setTimeout(() => {
      setRun((r) => {
        if (!r || r.stage !== "running") return r;
        if (r.problems.length) return { ...r, stage: "unfair" };
        if (r.instrument === "stopwatch") return { ...r, stage: "stopwatch" };
        return { ...r, stage: "reading" };
      });
    }, ms);
    return () => clearTimeout(timer);
  }, [run?.stage, run?.noChange]);

  const startRun = useCallback(() => {
    const found = planProblems(plan);
    const attempt = trials.filter((t) => t.tempC === temp).length + 1;
    const reading = readingFor(temp, attempt);
    const instrument = instrumentFor(attempt);
    setNotice("");
    setTyped("");
    setRun({
      tempC: temp,
      attempt,
      seconds: reading.seconds,
      noChange: reading.noChange,
      problems: found,
      instrument,
      stage: found.length ? "running" : instrument === "thermometer" ? "thermometer" : "running",
      error: "",
    });
  }, [plan, temp, trials]);

  const submitInstrument = useCallback(() => {
    setRun((r) => {
      if (!r) return r;
      const truth = r.instrument === "thermometer" ? r.tempC : r.seconds;
      if (!readingIsRight(r.instrument, typed, truth)) {
        return { ...r, error: readingHint(r.instrument, truth) };
      }
      return { ...r, error: "", stage: "reading" };
    });
    setTyped("");
  }, [typed]);

  const record = useCallback(() => {
    if (!run) return;
    trialId.current += 1;
    setTrials((list) => [
      ...list,
      {
        id: `t${trialId.current}`,
        tempC: run.tempC,
        attempt: run.attempt,
        seconds: run.seconds,
        noChange: run.noChange,
        excluded: false,
      },
    ]);
    setRun({ ...run, stage: "recorded" });
  }, [run]);

  // The one button on a result that could not be recorded. It performs whichever fix the problem
  // names: hold the constants, measure the time, or change the temperature instead.
  // The one button on a result that could not be recorded: it does the fix itself.
  const resetConstantsAndRetry = useCallback(() => {
    setPlan((p) => holdEverythingElse(p));
    setRun(null);
    setNotice("Constants reset. Now only the temperature changes, so the next trial counts.");
  }, []);

  const fixPlan = useCallback(
    (problems = []) => {
      const first = problems[0];
      if (!first) return;
      if (first.code === "wrong-dependent" || first.code === "dependent-constant") {
        setPlan((p) => ({ ...p, dependent: "time" }));
        setRun(null);
        setNotice("You now measure the time. Run the trial again.");
        return;
      }
      if (first.code === "wrong-independent") {
        setPlan((p) => ({ ...p, independent: "temperature" }));
        setRun(null);
        setNotice("You now change the temperature. Run the trial again.");
        return;
      }
      resetConstantsAndRetry();
    },
    [resetConstantsAndRetry]
  );


  const toggleConstant = (id) =>
    setPlan((p) => ({
      ...p,
      constant: p.constant.includes(id) ? p.constant.filter((x) => x !== id) : [...p.constant, id],
    }));

  // The steps are the screens: 0 what you change (and at which temperatures), 1 what you measure,
  // 2 keeping it fair, 3 the trial.
  const stepIndex = stage === "design" ? designStep : 3;
  const maxReachable = !plan.independent
    ? 0
    : plan.independent !== "temperature" || plan.dependent !== "time" || tempsProblem
      ? 1
      : planIsFair
        ? 3
        : 2;
  const goStep = (i) => {
    if (i <= 2) {
      setStage("design");
      setDesignStep(i);
    } else if (planIsFair) {
      setStage("bench");
    }
  };

  // "Show me how": the shared kit walks the screen through the correct plan, one choice at a time,
  // with one sentence above each saying why. Stopping leaves everything already chosen in place, so
  // he can take over from wherever he stopped.
  const showMe = useShowMeHow([
    {
      why: "We change temperature because the water bath is the one thing this bench lets you change.",
      run: () => {
        setStage("design");
        setDesignStep(0);
        setPlan((p) => ({ ...p, independent: "temperature" }));
      },
    },
    {
      why: "We test 20, 30, 40, 50 and 60 °C, so the graph can rise and fall and the top of the bath is in the plan.",
      run: () => setPlan((p) => ({ ...p, temps: [...TEMPERATURES].slice(1) })),
    },
    {
      why: "We measure the time for the starch to disappear, because iodine gives us the moment the colour goes, not a concentration.",
      run: () => {
        setStage("design");
        setDesignStep(1);
        setPlan((p) => ({ ...p, dependent: "time" }));
      },
    },
    {
      why: "We hold pH, starch, enzyme and volume the same, so temperature is the only thing that differs between trials.",
      run: () => {
        setStage("design");
        setDesignStep(2);
        setPlan((p) => holdEverythingElse({ ...p, dependent: "time" }));
      },
    },
    {
      why: "That is a fair test. The bench is yours now: run the trials yourself, and change any choice you like.",
      run: () => setStage("bench"),
    },
  ]);

  // A new plan can leave the bench pointing at a temperature that is no longer planned.
  useEffect(() => {
    if (plan.temps.length && !plan.temps.includes(temp)) setTemp(plan.temps[0]);
  }, [plan.temps, temp]);

  // The bank question is read from the same table the practice pages use, so the wording and the
  // accepted answers are Cambridge's, not ours.
  useEffect(() => {
    if (stage !== "exit" || exitStep !== 1 || bank || bankError) return;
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
  }, [stage, exitStep, bank, bankError]);

  const tubeCleared = Boolean(run && !run.noChange && ["running", "stopwatch", "reading", "recorded"].includes(run.stage));
  const showResults = trials.length > 0 || Boolean(run && ["running", "stopwatch", "reading", "recorded"].includes(run.stage));

  return (
    <div className="mx-auto w-full max-w-xl">
      {showGuide && <FirstRunGuide firstRun={guideIsFirstRun} onClose={closeGuide} />}

      <ShowMeBar
        running={showMe.running}
        index={showMe.index}
        total={showMe.total}
        why={showMe.current?.why}
        onStop={showMe.stop}
      />

      {(stage !== "design" || designStep === 2) && <ConstantsBar />}

      <header className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Virtual lab · Paper 6 skill
          </p>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight">Enzyme and temperature</h1>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <SimulatedChip />
          <button
            type="button"
            onClick={() => {
              setGuideIsFirstRun(false);
              setShowGuide(true);
            }}
            aria-label="How this works"
            className="grid size-8 place-items-center rounded-full border border-border text-muted-foreground transition hover:text-foreground"
          >
            <HelpCircle className="size-4" />
          </button>
        </div>
      </header>

      {stage !== "exit" && (
        <Stepper current={stepIndex} maxReachable={maxReachable} onGo={goStep} />
      )}

      {stage === "design" && (
        <div className="mt-4 space-y-4">
          {designStep === 0 && (
            <>
              <p className="text-sm text-muted-foreground">
                The tube holds starch and iodine, which is blue-black. Amylase breaks the starch down
                and the blue fades. First decide what you are testing.
              </p>
              <Step label="What will you change?">
                <p className="mb-2 text-[12px] text-muted-foreground">Tap the one thing you will change.</p>
                <div className="space-y-2">
                  {VARIABLES.map((v) => (
                    <VariableCard
                      key={v.id}
                      label={v.label}
                      note={v.note}
                      selected={plan.independent === v.id}
                      onSelect={() => setPlan((p) => ({ ...p, independent: v.id }))}
                    />
                  ))}
                </div>
                {plan.independent === "temperature" && (
                  <WhyLine>
                    temperature is the one thing this bench lets you change, and amylase works faster as
                    it warms up and stops when it gets too hot.
                  </WhyLine>
                )}
                {plan.independent && plan.independent !== "temperature" && (
                  <NotQuiteLine>
                    <p>
                      This bench can only change the temperature. The other three are things you would
                      hold the same, not things you can change here.
                    </p>
                    <button
                      type="button"
                      onClick={() => setPlan((p) => ({ ...p, independent: "temperature" }))}
                      className="mt-2 inline-flex h-10 items-center rounded-xl bg-amber-600 px-3 text-[13px] font-semibold text-white transition hover:opacity-90"
                    >
                      Change the temperature
                    </button>
                  </NotQuiteLine>
                )}
              </Step>

              <Step label="Which temperatures will you test?">
                <p className="mb-2 text-[12px] leading-snug text-muted-foreground">
                  These are the temperatures your trials will cover. Tap to add or remove one.
                </p>
                <div className="flex flex-wrap gap-2">
                  {TEMPERATURES.map((t) => {
                    const picked = plan.temps.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={picked}
                        onClick={() =>
                          setPlan((p) => ({
                            ...p,
                            temps: picked
                              ? p.temps.filter((x) => x !== t)
                              : [...p.temps, t].sort((a, b) => a - b),
                          }))
                        }
                        className={cx(
                          "h-11 min-w-[64px] rounded-xl border px-3 text-sm font-semibold tabular-nums transition",
                          picked
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-card text-foreground hover:border-primary/50"
                        )}
                      >
                        {t} °C
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">{plan.temps.length} chosen</p>
                {tempsProblem ? (
                  <NotQuiteLine>{tempsProblem}</NotQuiteLine>
                ) : (
                  <WhyLine>
                    four or more temperatures across the whole range is right: your graph can rise and
                    fall, and you will meet what happens at the top of the bath in your own readings.
                  </WhyLine>
                )}
              </Step>
            </>
          )}

          {designStep === 1 && (
            <Step label="What will you measure?">
              <p className="mb-2 text-[12px] text-muted-foreground">
                Tap the one thing you will measure each time.
              </p>
              <div className="space-y-2">
                {DEPENDENT_CHOICES.map((v) => (
                  <VariableCard
                    key={v.id}
                    label={v.label}
                    note={v.note}
                    selected={plan.dependent === v.id}
                    onSelect={() => setPlan((p) => ({ ...p, dependent: v.id }))}
                  />
                ))}
              </div>
              {plan.dependent === "time" && (
                <WhyLine>
                  time is right: iodine only tells you whether the starch is still there, so the
                  seconds until the colour goes is the one reading this bench can give.
                </WhyLine>
              )}
              {plan.dependent && plan.dependent !== "time" && (
                <NotQuiteLine>
                  <p>{IODINE_EXPLANATION}</p>
                  <button
                    type="button"
                    onClick={() => setPlan((p) => ({ ...p, dependent: "time" }))}
                    className="mt-2 inline-flex h-10 items-center rounded-xl bg-amber-600 px-3 text-[13px] font-semibold text-white transition hover:opacity-90"
                  >
                    Measure the time instead
                  </button>
                </NotQuiteLine>
              )}
            </Step>
          )}

          {designStep === 2 && (
            <Step label="Keep everything else the same">
              <p className="mb-2 text-[12px] leading-snug text-muted-foreground">
                Tap each row to hold it the same in every trial. A fair test changes one thing only, so
                every row here has to be held.
              </p>
              <div className="space-y-2">
                {VARIABLES.filter((v) => v.id !== plan.independent).map((v) => (
                  <ConstantRow
                    key={v.id}
                    label={v.label}
                    note={v.note}
                    held={plan.constant.includes(v.id)}
                    onChange={() => toggleConstant(v.id)}
                  />
                ))}
              </div>

              {planIsFair ? (
                <WhyLine>
                  every other variable is held, so the only thing that changes between trials is
                  temperature, and any difference in your readings comes from that.
                </WhyLine>
              ) : (
                <NotQuiteLine>
                  <p>
                    {changing.length === 1
                      ? "One row is still changing."
                      : `${changing.length} rows are still changing.`}{" "}
                    Holding one is not enough: a fair test holds every one of them.
                  </p>
                  <button
                    type="button"
                    onClick={() => setPlan((p) => holdEverythingElse(p))}
                    className="mt-2 inline-flex h-10 items-center rounded-xl bg-amber-600 px-3 text-[13px] font-semibold text-white transition hover:opacity-90"
                  >
                    Hold everything else the same
                  </button>
                </NotQuiteLine>
              )}
            </Step>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {designStep > 0 && (
              <button type="button" className={quietButton} onClick={() => setDesignStep((s) => s - 1)}>
                Back
              </button>
            )}
            <ShowMeHowButton onClick={showMe.start} />
            {designStep < 2 ? (
              <button
                type="button"
                className={cx(primaryButton, "flex-1")}
                disabled={
                  designStep === 0
                    ? plan.independent !== "temperature" || Boolean(tempsProblem)
                    : plan.dependent !== "time"
                }
                onClick={() => setDesignStep((s) => s + 1)}
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                className={cx(primaryButton, "flex-1")}
                disabled={!planIsFair}
                onClick={() => setStage("bench")}
              >
                Go to the trial
              </button>
            )}
          </div>
        </div>
      )}

      {stage === "bench" && (
        <div className="mt-4 space-y-4">
          <button type="button" className={quietButton} onClick={() => { setStage("design"); setDesignStep(2); }}>
            Back to the steps
          </button>

          {notice && (
            <p className="rounded-xl border border-emerald-300/70 bg-emerald-50 px-3 py-2 text-[12px] leading-snug text-emerald-900">
              {notice}
            </p>
          )}

          <div className="rounded-2xl border border-border/60 bg-card p-4">
            <div className="flex items-end justify-between">
              <span className="text-sm font-semibold">Water bath temperature</span>
              <span className="text-2xl font-semibold tabular-nums">{temp} °C</span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Your plan. Tap a temperature to set the bath to it.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {plannedTemps.map((t) => {
                const picked = t === temp;
                const done = trials.some((tr) => tr.tempC === t);
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={picked}
                    onClick={() => {
                      setTemp(t);
                      setRun(null);
                    }}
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
            <p className="mt-2 text-[11px] text-muted-foreground">
              Only the temperature changes. Everything else in the bar above stays the same.
            </p>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">The tube</h2>
              <SimulatedChip />
            </div>

            <div className="mt-3 flex items-start gap-4">
              <IodineTube runKey={`${run?.tempC ?? 0}:${run?.attempt ?? 0}`} cleared={tubeCleared} ms={run?.noChange ? NO_CHANGE_MS : RUN_MS} />
              <div className="min-w-0 flex-1">
                {!run && (
                  <p className="text-[12px] leading-snug text-muted-foreground">
                    Run a trial to see what the iodine does at {temp} °C. The tube clears in a few
                    seconds on screen; the reading is the time it took in the lab.
                  </p>
                )}
                {run?.stage === "thermometer" && (
                  <div>
                    <p className="text-[12px] font-medium">Read the thermometer before you start.</p>
                    <p className="mt-1 text-[12px] leading-snug text-muted-foreground">
                      The water bath has to be at {temp} °C. What does the thermometer read?
                    </p>
                  </div>
                )}
                {run?.stage === "running" && (
                  <p className="text-[12px] leading-snug text-muted-foreground">
                    The enzyme is working on the starch. Watch the colour.
                  </p>
                )}
                {run?.stage === "stopwatch" && (
                  <p className="text-[12px] leading-snug text-muted-foreground">
                    You stopped the stopwatch yourself. Read it and type the time in seconds.
                  </p>
                )}
                {run?.stage === "reading" && !run.noChange && (
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      Time for the starch to disappear
                    </p>
                    <p className="mt-1 text-3xl font-semibold tabular-nums">
                      {run.seconds} <span className="text-base font-medium text-muted-foreground">s</span>
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">Simulated reading.</p>
                  </div>
                )}
                {run?.stage === "reading" && run.noChange && (
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      Time for the starch to disappear
                    </p>
                    <p className="mt-1 text-2xl font-semibold">no change</p>
                    <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                      The iodine stayed blue for the whole time you waited. Simulated reading.
                    </p>
                  </div>
                )}
                {run?.stage === "recorded" && (
                  <p className="text-[12px] font-medium text-emerald-700">
                    Recorded. The table and the graph have it.
                  </p>
                )}
                {run?.stage === "unfair" && (
                  <p className="text-[12px] font-medium text-amber-700">Not recorded.</p>
                )}
              </div>
            </div>

            {run?.stage === "thermometer" && (
              <div className="mt-3 rounded-xl border border-border bg-muted/40 p-3">
                <div className="flex items-center gap-3">
                  <Thermometer valueC={run.tempC} />
                  <div className="min-w-0 flex-1">
                    <label htmlFor="thermo" className="text-[12px] font-medium">
                      Thermometer reading / °C
                    </label>
                    <input
                      id="thermo"
                      inputMode="numeric"
                      value={typed}
                      onChange={(e) => setTyped(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-border bg-card px-3 text-sm tabular-nums"
                      placeholder="type the number"
                    />
                    {run.error && <p className="mt-1 text-[11px] text-amber-700">{run.error}</p>}
                    <button type="button" className={cx(primaryButton, "mt-2")} onClick={submitInstrument}>
                      Set the water bath
                    </button>
                  </div>
                </div>
              </div>
            )}

            {run?.stage === "stopwatch" && (
              <div className="mt-3 rounded-xl border border-border bg-muted/40 p-3">
                <Stopwatch seconds={run.seconds} />
                <label htmlFor="stop" className="mt-2 block text-[12px] font-medium">
                  Stopwatch reading / s
                </label>
                <input
                  id="stop"
                  inputMode="numeric"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-border bg-card px-3 text-sm tabular-nums"
                  placeholder="type the number"
                />
                {run.error && <p className="mt-1 text-[11px] text-amber-700">{run.error}</p>}
                <button type="button" className={cx(primaryButton, "mt-2")} onClick={submitInstrument}>
                  Use this reading
                </button>
              </div>
            )}

            {run?.stage === "unfair" && (
              <NotRecordedPanel problems={run.problems} plan={plan} onFix={() => fixPlan(run.problems)} />
            )}

            {!planIsFair && (
              <NotRecordedPanel
                problems={planProblems(plan)}
                plan={plan}
                onFix={() => fixPlan(planProblems(plan))}
              />
            )}

            {planIsFair && (!run || run.stage === "recorded") && (
              <button type="button" className={cx(primaryButton, "mt-3")} onClick={startRun}>
                Run a trial at {temp} °C
              </button>
            )}

            {run?.stage === "reading" && (
              <button type="button" className={cx(primaryButton, "mt-3")} onClick={record}>
                Record this reading
              </button>
            )}
          </div>

          {anomaly && (
            <div className="rounded-xl border border-amber-300/70 bg-amber-50 p-3">
              <p className="text-[12px] leading-snug text-amber-900">
                Your three readings at {anomaly.tempC} °C are {anomaly.others.map((r) => r.seconds).join(" s, ")} s
                and <strong>{anomaly.reading.seconds} s</strong>. The {anomaly.reading.seconds} s reading does
                not fit the others. You can exclude it and take the mean again, but only if you say why.
              </p>
            </div>
          )}

          {showResults && (
            <>
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-sm font-semibold">Your results</h2>
                  <SimulatedChip />
                </div>
                <ResultsTable
                  rows={rows}
                  pending={
                    run && ["running", "stopwatch", "reading"].includes(run.stage)
                      ? { tempC: run.tempC, text: run.stage === "reading" ? "waiting for you to record it" : "recording…" }
                      : null
                  }
                  excludeId={anomaly?.reading.id}
                  onExclude={(id) => setTrials((list) => list.map((t) => (t.id === id ? { ...t, excluded: true } : t)))}
                  onRestore={(id) => setTrials((list) => list.map((t) => (t.id === id ? { ...t, excluded: false } : t)))}
                />
              </div>

              <div>
                <h2 className="mb-2 text-sm font-semibold">Your graph</h2>
                <div className="rounded-xl border border-border bg-card p-2">
                  <PointsGraph rows={rows} />
                </div>
              </div>
            </>
          )}

          <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
            <p className="text-[12px] leading-snug">
              <span className="font-semibold">Next: </span>
              {nextTask(trials)}
            </p>
          </div>

          <button
            type="button"
            className={primaryButton}
            disabled={!canFinish(trials)}
            onClick={() => setStage("exit")}
          >
            Finish the experiment
          </button>
        </div>
      )}

      {stage === "exit" && (
        <div className="mt-4 space-y-4">
          {exitStep === 0 && (
            <Step label="One question on your own data">
              <p className="text-[13px] leading-snug">
                Look at your graph. At which temperature did the enzyme work fastest?
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {recordedTemps.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setOwnAnswer(t)}
                    className={cx(
                      "h-11 rounded-xl border text-sm font-medium tabular-nums transition",
                      ownAnswer === t
                        ? "border-primary bg-accent text-accent-foreground"
                        : "border-border bg-card hover:border-primary/50"
                    )}
                  >
                    {t} °C
                  </button>
                ))}
              </div>
              {ownAnswer !== null && (
                <p
                  className={cx(
                    "mt-3 rounded-lg px-3 py-2 text-[12px] leading-snug",
                    ownAnswer === optimum ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"
                  )}
                >
                  {ownAnswer === optimum
                    ? `Yes. ${optimum} °C is the shortest time on your graph, so the enzyme works fastest there.`
                    : `Not quite. Look for the lowest point on your graph: your fastest reading is at ${optimum} °C.`}
                </p>
              )}
              <button
                type="button"
                className={cx(primaryButton, "mt-3")}
                disabled={ownAnswer === null}
                onClick={() => setExitStep(1)}
              >
                Next: a real Paper 6 question
              </button>
            </Step>
          )}

          {exitStep === 1 && (
            <div className="space-y-3">
              <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
                <p className="text-[12px] leading-snug">
                  Now the same skill in Cambridge&apos;s words. This is a real Paper 6 question from the
                  bank, {EXPERIMENT.bankQuestionCode}.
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
              <button type="button" className={primaryButton} disabled={!bankResult} onClick={() => setExitStep(2)}>
                Finish
              </button>
            </div>
          )}

          {exitStep === 2 && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-border/60 bg-card p-4">
                <h2 className="text-base font-semibold">You found it yourself</h2>
                <p className="mt-2 text-[13px] leading-snug text-muted-foreground">
                  Your fastest reading was at {optimum} °C, and at 60 °C the iodine never cleared. Heat
                  above the optimum changes the shape of the enzyme until it stops working: it is
                  denatured. That is why there was no time to record at 60 °C.
                </p>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[13px] leading-snug">
                  <li>One variable changed, one measured, the rest held constant.</li>
                  <li>Change two things at once and you cannot say which one caused the result.</li>
                  <li>A repeat that does not fit the others is excluded, with a reason, and the mean is taken again.</li>
                  <li>The unit belongs in the column heading, not in the cell.</li>
                </ul>
                <p className="mt-3 text-[11px] text-muted-foreground">
                  Every reading in this experiment was simulated, not measured in a lab.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/dashboard" className={quietButton}>
                  Back to the dashboard
                </Link>
                <button
                  type="button"
                  className={quietButton}
                  onClick={() => {
                    setStage("design");
                    setDesignStep(0);
                    setPlan({ independent: "", dependent: "", constant: [] });
                    setTrials([]);
                    setRun(null);
                    setExitStep(0);
                    setOwnAnswer(null);
                    setBankResult(null);
                  }}
                >
                  Run the experiment again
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
  const feature = useFeature("enzyme_lab");
  if (profileLoading || feature.loading) return null;
  if (!feature.visible) return <ExperimentClosed />;
  return <ExperimentEnzyme />;
}
