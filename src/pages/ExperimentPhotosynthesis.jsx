// src/pages/ExperimentPhotosynthesis.jsx
//
// The second live experiment: photosynthesis and light, Paper 6 style, one page, phone first. It
// follows the enzyme lab's shape on purpose, because that shape is the one the owner asked for:
// named steps always on screen, one question per step, the student choosing the values to test, a
// fair-test step that will not let the trial run until every constant is held, every wrong choice
// explained with a one-tap fix, "Show me how" on every step, and the table and the graph built from
// his own readings.
//
// The experiment is 0610/62 Oct/Nov 2020 Q2(b): an aquatic plant, a lamp at different distances,
// the bubbles of oxygen counted in three minutes, and the rate given per minute. The simulated
// readings are that paper's own table.
//
// Every number on this page is simulated, and says so.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { HelpCircle } from "lucide-react";

import QuestionCard from "../components/QuestionCard";
import FirstRunGuide from "../components/experiment/FirstRunGuide";
import RateGraph from "../components/experiment/RateGraph";
import RateTable from "../components/experiment/RateTable";
import Stepper from "../components/experiment/Stepper";
import { ShowMeBar, ShowMeHowButton, useShowMeHow } from "../components/experiment/ShowMeHow";
import { BubbleCounter, PhotoBench } from "../components/experiment/PhotoBench";
import { ConstantRow, ConstantsBar, SimulatedChip, VariableCard } from "../components/experiment/LabKit";
import { useAuth } from "../lib/auth";
import { useFeature } from "../lib/features";
import { guideSeen, markGuideSeen } from "../lib/labGuide";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";
import {
  COUNT_SECONDS,
  DISTANCES,
  PHOTO_CONSTANTS,
  PHOTO_DEPENDENT_CHOICES,
  PHOTO_EXPERIMENT,
  PHOTO_VARIABLES,
  photoAnomalyAt,
  photoCanFinish,
  photoFixLabel,
  photoHoldEverythingElse,
  photoInstrumentFor,
  photoNextTask,
  photoPlanProblems,
  photoReadingFor,
  photoReadingHint,
  photoReadingIsRight,
  photoShortReason,
  photoStillChanging,
  photoTableRows,
  planDistancesProblem,
  plateauOf,
} from "../lib/photosynthesis";

const RUN_MS = 3200;

const primaryButton =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50";
const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-medium text-foreground transition hover:bg-muted";

const noop = () => {};

// A sentence under a choice saying why that choice is the right one.
function WhyLine({ children }) {
  return (
    <p className="mt-2 rounded-xl border border-emerald-300/70 bg-emerald-50 px-3 py-2 text-[12px] leading-snug text-emerald-900">
      <span className="font-semibold">Why this is right: </span>
      {children}
    </p>
  );
}

// The same shape for a choice that is not right, with the reason and a button that fixes it.
function NotQuiteLine({ children }) {
  return (
    <div className="mt-2 rounded-xl border border-amber-400/70 bg-amber-50 px-3 py-2 text-[12px] leading-snug text-amber-900">
      {children}
    </div>
  );
}

// Why each wrong choice is wrong, in this bench's terms. Temperature and carbon dioxide are the two
// other variables the papers really change, so those refusals say so instead of calling the choice
// silly.
const INDEPENDENT_EXPLANATIONS = {
  temperature:
    "Temperature is a fair variable for this experiment: 0610/61 Oct/Nov 2021 Q2 changes the temperature instead of the light. This bench has no water bath, so the water stays at 25 °C and only the lamp would change.",
  co2: "Carbon dioxide concentration is the other variable these papers change: 0610/63 May/June 2021 Q2 uses five concentrations. This bench cannot add or remove sodium hydrogencarbonate, so the water stays at 1% and only the lamp would change.",
  plant:
    "The plant has to be the same sprig in every trial. A different plant photosynthesises at a different rate, so you could not tell whether the lamp or the plant caused the change.",
  time: "The count runs for three minutes every time. Changing that changes how many bubbles you count without changing the light at all.",
  lamp: "A different bulb changes the light as well as moving the lamp does, so two things would change at once. Keep the 60 W bulb and move it instead.",
};

const DEPENDENT_EXPLANATIONS = {
  volume:
    "A gas syringe measures the volume of gas and is the more accurate method: Cambridge's own six-mark plan asks for one, and 0610/63 May/June 2021 Q2(c) says counting bubbles is not an accurate way to measure volume. This bench has a bubble counter, not a syringe, so it cannot give you a volume.",
  indicator:
    "Hydrogencarbonate indicator shows a colour, not a rate: it goes purple, red or yellow with the carbon dioxide left in the water, as in 0610/62 May/June 2018 Q2(b)(i). This bench counts bubbles, so there is no colour to read.",
  temperature:
    "The water is held at 25 °C in every trial, so the thermometer would read the same number every time and your graph would be a flat line.",
};

// A result that cannot be recorded. The headline stays calm and the fix is one tap, but the panel
// says why the choice was wrong, because "not recorded" on its own teaches nothing.
function NotRecordedPanel({ problems = [], plan = {}, onFix }) {
  const first = problems[0];
  if (!first) return null;
  const explain =
    first.code === "wrong-dependent" || first.code === "dependent-constant"
      ? DEPENDENT_EXPLANATIONS[plan.dependent]
      : first.code === "wrong-independent"
        ? INDEPENDENT_EXPLANATIONS[plan.independent]
        : null;
  return (
    <div className="mt-3 rounded-xl border border-amber-400/70 bg-amber-50 p-3">
      <p className="text-[13px] font-semibold text-amber-900">This result can&apos;t be recorded yet</p>
      <p className="mt-1 text-[12px] leading-snug text-amber-900">{photoShortReason(problems, plan)}</p>
      {explain && <p className="mt-1.5 text-[12px] leading-snug text-amber-900">{explain}</p>}
      {onFix && (
        <button
          type="button"
          onClick={onFix}
          className="mt-2 inline-flex h-11 items-center rounded-xl bg-amber-600 px-4 text-[13px] font-semibold text-white transition hover:opacity-90"
        >
          {photoFixLabel(problems)}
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

// The guide's pictures, in this experiment's words rather than the enzyme lab's.
function PictureOneThing() {
  return (
    <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-hidden="true">
      <rect x="4" y="8" width="56" height="14" rx="4" fill="#eaf1ff" stroke="#2563eb" strokeWidth="1.5" />
      <circle cx="13" cy="15" r="4" fill="#2563eb" />
      <circle cx="13" cy="15" r="1.6" fill="#ffffff" />
      <rect x="21" y="12" width="30" height="2.4" rx="1.2" fill="#93a7c4" />
      <rect x="21" y="16.6" width="20" height="2.2" rx="1.1" fill="#c3cfe0" />
      <rect x="4" y="26" width="56" height="14" rx="4" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
      <circle cx="13" cy="33" r="4" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.5" />
      <rect x="21" y="30" width="26" height="2.4" rx="1.2" fill="#93a7c4" />
      <rect x="21" y="34.6" width="16" height="2.2" rx="1.1" fill="#c3cfe0" />
      <text x="32" y="56" fontSize="9" fill="#2563eb" textAnchor="middle" fontWeight="600">
        one thing
      </text>
    </svg>
  );
}

function PictureMeasure() {
  return (
    <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-hidden="true">
      <rect x="6" y="10" width="14" height="38" rx="3" fill="#eaf1ff" stroke="#94a3b8" strokeWidth="1.5" />
      <line x1="13" y1="42" x2="13" y2="20" stroke="#166534" strokeWidth="2" />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={14 + i * 2} cy={30 - i * 7} r={1.4 + i * 0.3} fill="#2563eb" />
      ))}
      <rect x="30" y="14" width="28" height="22" rx="4" fill="#0f172a" />
      <text x="44" y="30" fontSize="11" fill="#e2e8f0" textAnchor="middle" fontWeight="600">
        312
      </text>
      <text x="32" y="56" fontSize="9" fill="#2563eb" textAnchor="middle" fontWeight="600">
        a count
      </text>
    </svg>
  );
}

function PictureHeld() {
  return (
    <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-hidden="true">
      {[6, 20, 34].map((y) => (
        <g key={y}>
          <rect x="4" y={y} width="56" height="12" rx="4" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="9" y={y + 4} width="34" height="2.2" rx="1.1" fill="#93a7c4" />
          <rect x="48" y={y + 2.5} width="7" height="7" rx="2" fill="#10b981" />
          <path d="M49.6 6.4 l1.6 1.7 2.6-2.8" stroke="#ffffff" strokeWidth="1.4" fill="none" transform={`translate(0 ${y})`} />
        </g>
      ))}
      <text x="32" y="58" fontSize="9" fill="#059669" textAnchor="middle" fontWeight="600">
        held the same
      </text>
    </svg>
  );
}

function PictureRead() {
  return (
    <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-hidden="true">
      <line x1="4" y1="40" x2="60" y2="40" stroke="#94a3b8" strokeWidth="2" />
      {[8, 20, 32, 44, 56].map((x) => (
        <line key={x} x1={x} y1="40" x2={x} y2="46" stroke="#94a3b8" strokeWidth="1.2" />
      ))}
      <circle cx="32" cy="22" r="7" fill="#fde68a" stroke="#b45309" strokeWidth="1.5" />
      <line x1="32" y1="29" x2="32" y2="40" stroke="#64748b" strokeWidth="2" />
      <text x="32" y="58" fontSize="9" fill="#2563eb" textAnchor="middle" fontWeight="600">
        the reading
      </text>
    </svg>
  );
}

const GUIDE_STEPS = [
  {
    n: 1,
    title: "Decide what you change",
    line: "One thing, and the distances you will move the lamp to.",
    Picture: PictureOneThing,
  },
  {
    n: 2,
    title: "Decide what you measure",
    line: "One reading each time. The counter counts the bubbles of oxygen.",
    Picture: PictureMeasure,
  },
  {
    n: 3,
    title: "Keep everything else the same",
    line: "Hold every other row. The bar at the top shows what is held while you work.",
    Picture: PictureHeld,
  },
  {
    n: 4,
    title: "Run the trial and record it",
    line: "Set the distance, read the rule, watch the counter, record the count.",
    Picture: PictureRead,
  },
];

// The plateau question's options. One is right, and the other two are the two things a student
// actually says at this point.
const PLATEAU_OPTIONS = [
  {
    id: "limiting",
    label: "Another factor, such as carbon dioxide concentration or temperature, is now limiting photosynthesis.",
    correct: true,
  },
  { id: "stopped", label: "The plant has stopped photosynthesising because the lamp is too close." },
  { id: "counted", label: "The counter missed bubbles because they were coming out too fast to count." },
];

export default function ExperimentPhotosynthesis() {
  const { user } = useAuth();
  const [showGuide, setShowGuide] = useState(false);
  const [guideIsFirstRun, setGuideIsFirstRun] = useState(false);
  const [stage, setStage] = useState("design");
  const [designStep, setDesignStep] = useState(0);
  const [plan, setPlan] = useState({ independent: "", dependent: "", constant: [], distances: [] });
  const [distance, setDistance] = useState(120);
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

  const rows = useMemo(() => photoTableRows(trials), [trials]);
  const anomaly = useMemo(() => photoAnomalyAt(trials), [trials]);
  const changing = useMemo(() => photoStillChanging(plan), [plan]);
  const plateau = useMemo(() => plateauOf(trials), [trials]);
  const distancesProblem = planDistancesProblem(plan.distances);
  // Ready means: the one thing you change is the one thing this bench can change, you measure the
  // thing it can measure, and your distances cover the range.
  const planIsReady = plan.independent === "light" && plan.dependent === "bubbles" && !distancesProblem;
  const planIsFair = planIsReady && changing.length === 0;
  const plannedDistances = plan.distances.length ? [...plan.distances].sort((a, b) => a - b) : DISTANCES;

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

  // The trial runs on screen in a few seconds; the reading is the count it really made.
  useEffect(() => {
    if (run?.stage !== "running") return undefined;
    const timer = setTimeout(() => {
      setRun((r) => {
        if (!r || r.stage !== "running") return r;
        if (r.problems.length) return { ...r, stage: "unfair" };
        return { ...r, stage: "counter" };
      });
    }, RUN_MS);
    return () => clearTimeout(timer);
  }, [run?.stage]);

  const startRun = useCallback(
    (atDistance = distance) => {
      const found = photoPlanProblems(plan);
      const attempt = trials.filter((t) => t.distanceCm === atDistance).length + 1;
      const reading = photoReadingFor(atDistance, attempt);
      const instrument = photoInstrumentFor(attempt);
      setNotice("");
      setTyped("");
      setRun({
        distanceCm: atDistance,
        attempt,
        bubbles: reading.bubbles,
        problems: found,
        instrument,
        stage: found.length ? "running" : instrument === "rule" ? "rule" : "running",
        error: "",
      });
    },
    [plan, distance, trials]
  );

  const submitInstrument = useCallback(() => {
    setRun((r) => {
      if (!r) return r;
      const truth = r.instrument === "rule" ? r.distanceCm : r.bubbles;
      if (!photoReadingIsRight(r.instrument, typed, truth)) {
        return { ...r, error: photoReadingHint(r.instrument, truth) };
      }
      // Once the rule has been read the lamp is set, and the next reading is the counter's: the
      // instrument has to move on with the stage, or the counter would be checked against a distance.
      if (r.instrument === "rule") return { ...r, error: "", instrument: "counter", stage: "running" };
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
        distanceCm: run.distanceCm,
        attempt: run.attempt,
        bubbles: run.bubbles,
        excluded: false,
      },
    ]);
    setRun({ ...run, stage: "recorded" });
  }, [run]);

  // The one button on a result that could not be recorded: it does the fix itself.
  const fixPlan = useCallback((problems = []) => {
    const first = problems[0];
    if (!first) return;
    if (first.code === "wrong-dependent" || first.code === "dependent-constant") {
      setPlan((p) => ({ ...p, dependent: "bubbles" }));
      setRun(null);
      setNotice("You now count the bubbles. Run the trial again.");
      return;
    }
    if (first.code === "wrong-independent") {
      setPlan((p) => ({ ...p, independent: "light" }));
      setRun(null);
      setNotice("You now change the light. Run the trial again.");
      return;
    }
    setPlan((p) => photoHoldEverythingElse(p));
    setRun(null);
    setNotice("Constants reset. Now only the light changes, so the next trial counts.");
  }, []);

  const toggleConstant = (id) =>
    setPlan((p) => ({
      ...p,
      constant: p.constant.includes(id) ? p.constant.filter((x) => x !== id) : [...p.constant, id],
    }));

  const toggleDistance = (d) =>
    setPlan((p) => ({
      ...p,
      distances: p.distances.includes(d)
        ? p.distances.filter((x) => x !== d)
        : [...p.distances, d].sort((a, b) => a - b),
    }));

  // The steps are the screens: 0 what you change (and at which distances), 1 what you measure,
  // 2 keeping it fair, 3 the trial.
  const stepIndex = stage === "design" ? designStep : 3;
  const maxReachable = !plan.independent
    ? 0
    : plan.independent !== "light" || plan.dependent !== "bubbles" || distancesProblem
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
  // with one sentence above each saying why. Stopping leaves everything already chosen in place.
  const showMe = useShowMeHow([
    {
      why: "We change the light, because moving the lamp is the one thing this bench can change.",
      run: () => {
        setStage("design");
        setDesignStep(0);
        setPlan((p) => ({ ...p, independent: "light" }));
      },
    },
    {
      why: "We test 80, 100, 140 and 180 cm: four distances, and the nearest two are close enough for the rate to stop rising.",
      run: () => setPlan((p) => ({ ...p, distances: [80, 100, 140, 180] })),
    },
    {
      why: "We count the bubbles in three minutes, because dividing the count by three gives the rate per minute the paper asks for.",
      run: () => {
        setStage("design");
        setDesignStep(1);
        setPlan((p) => ({ ...p, dependent: "bubbles" }));
      },
    },
    {
      why: "We hold temperature, carbon dioxide, the plant, the time and the lamp the same, so the light is the only thing that differs.",
      run: () => {
        setStage("design");
        setDesignStep(2);
        setPlan((p) => photoHoldEverythingElse({ ...p, dependent: "bubbles" }));
      },
    },
    {
      why: "That is a fair test. The lamp goes to 80 cm and the trial runs: the counter does the counting, and you read it.",
      run: () => {
        setStage("bench");
        setDistance(80);
        startRun(80);
      },
    },
  ]);

  // A new plan can leave the bench pointing at a distance that is no longer planned.
  useEffect(() => {
    if (plan.distances.length && !plan.distances.includes(distance)) setDistance(plan.distances[0]);
  }, [plan.distances, distance]);

  // The bank question is read from the same table the practice pages use, so the wording and the
  // accepted answers are Cambridge's, not ours.
  useEffect(() => {
    if (stage !== "exit" || exitStep !== 1 || bank || bankError) return undefined;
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
  }, [stage, exitStep, bank, bankError]);

  const benchRunning = run?.stage === "running";
  const showResults = trials.length > 0 || Boolean(run && ["rule", "running", "counter", "reading", "recorded"].includes(run.stage));
  const plateauAnswer = PLATEAU_OPTIONS.find((o) => o.id === ownAnswer);

  return (
    <div className="mx-auto w-full max-w-xl">
      {showGuide && <FirstRunGuide firstRun={guideIsFirstRun} steps={GUIDE_STEPS} onClose={closeGuide} />}

      <ShowMeBar
        running={showMe.running}
        index={showMe.index}
        total={showMe.total}
        why={showMe.current?.why}
        onStop={showMe.stop}
      />

      {(stage !== "design" || designStep === 2) && <ConstantsBar constants={PHOTO_CONSTANTS} />}

      <header className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Virtual lab · Paper 6 skill
          </p>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight">Photosynthesis and light</h1>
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

      {stage !== "exit" && <Stepper current={stepIndex} maxReachable={maxReachable} onGo={goStep} />}

      {stage === "design" && (
        <div className="mt-4 space-y-4">
          {designStep === 0 && (
            <>
              <p className="text-sm text-muted-foreground">
                A plant in water gives off bubbles of oxygen as it photosynthesises. Move the lamp and
                the rate changes. First decide what you are testing.
              </p>
              <Step label="What will you change?">
                <p className="mb-2 text-[12px] text-muted-foreground">Tap the one thing you will change.</p>
                <div className="space-y-2">
                  {PHOTO_VARIABLES.map((v) => (
                    <VariableCard
                      key={v.id}
                      label={v.label}
                      note={v.note}
                      selected={plan.independent === v.id}
                      onSelect={() => setPlan((p) => ({ ...p, independent: v.id }))}
                    />
                  ))}
                </div>
                {plan.independent === "light" && (
                  <WhyLine>
                    light intensity is the one thing this bench lets you change: moving the lamp changes
                    how much light reaches the plant, and that is the variable this experiment is about.
                  </WhyLine>
                )}
                {plan.independent && plan.independent !== "light" && (
                  <NotQuiteLine>
                    <p>{INDEPENDENT_EXPLANATIONS[plan.independent]}</p>
                    <button
                      type="button"
                      onClick={() => setPlan((p) => ({ ...p, independent: "light" }))}
                      className="mt-2 inline-flex h-10 items-center rounded-xl bg-amber-600 px-3 text-[13px] font-semibold text-white transition hover:opacity-90"
                    >
                      Change the light instead
                    </button>
                  </NotQuiteLine>
                )}
              </Step>

              <Step label="Which distances will you test?">
                <p className="mb-2 text-[12px] leading-snug text-muted-foreground">
                  These are the distances your lamp will stand at. Tap to add or remove one.
                </p>
                <div className="flex flex-wrap gap-2">
                  {DISTANCES.map((d) => {
                    const picked = plan.distances.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={picked}
                        onClick={() => toggleDistance(d)}
                        className={cx(
                          "h-11 min-w-[64px] rounded-xl border px-3 text-sm font-semibold tabular-nums transition",
                          picked
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-card text-foreground hover:border-primary/50"
                        )}
                      >
                        {d} cm
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">{plan.distances.length} chosen</p>
                {distancesProblem ? (
                  <NotQuiteLine>
                    <p>{distancesProblem}</p>
                    <button
                      type="button"
                      onClick={() => setPlan((p) => ({ ...p, distances: [80, 100, 140, 180] }))}
                      className="mt-2 inline-flex h-10 items-center rounded-xl bg-amber-600 px-3 text-[13px] font-semibold text-white transition hover:opacity-90"
                    >
                      Use 80, 100, 140 and 180 cm
                    </button>
                  </NotQuiteLine>
                ) : (
                  <WhyLine>
                    four or more distances is right, and one of them has to be 80 or 100 cm: the rate
                    stops rising when the lamp is close, and that level stretch is what you are looking
                    for.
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
                {PHOTO_DEPENDENT_CHOICES.map((v) => (
                  <VariableCard
                    key={v.id}
                    label={v.label}
                    note={v.note}
                    selected={plan.dependent === v.id}
                    onSelect={() => setPlan((p) => ({ ...p, dependent: v.id }))}
                  />
                ))}
              </div>
              {plan.dependent === "bubbles" && (
                <WhyLine>
                  the counter counts every bubble of oxygen that leaves the plant in three minutes, and
                  dividing by three gives the rate per minute the paper asks for.
                </WhyLine>
              )}
              {plan.dependent && plan.dependent !== "bubbles" && (
                <NotQuiteLine>
                  <p>{DEPENDENT_EXPLANATIONS[plan.dependent]}</p>
                  <button
                    type="button"
                    onClick={() => setPlan((p) => ({ ...p, dependent: "bubbles" }))}
                    className="mt-2 inline-flex h-10 items-center rounded-xl bg-amber-600 px-3 text-[13px] font-semibold text-white transition hover:opacity-90"
                  >
                    Count the bubbles instead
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
                {PHOTO_VARIABLES.filter((v) => v.id !== plan.independent).map((v) => (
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
                  every other variable is held, so the only thing that changes between trials is the
                  light, and any difference in your readings comes from that.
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
                    onClick={() => setPlan((p) => photoHoldEverythingElse(p))}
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
                    ? plan.independent !== "light" || Boolean(distancesProblem)
                    : plan.dependent !== "bubbles"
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
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={quietButton}
              onClick={() => {
                setStage("design");
                setDesignStep(2);
              }}
            >
              Back to the steps
            </button>
            <ShowMeHowButton onClick={showMe.start} label="Show me how" />
          </div>

          {notice && (
            <p className="rounded-xl border border-emerald-300/70 bg-emerald-50 px-3 py-2 text-[12px] leading-snug text-emerald-900">
              {notice}
            </p>
          )}

          <div className="rounded-2xl border border-border/60 bg-card p-4">
            <div className="flex items-end justify-between">
              <span className="text-sm font-semibold">Distance of the lamp</span>
              <span className="text-2xl font-semibold tabular-nums">{distance} cm</span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Your plan. Tap a distance to move the lamp there.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {plannedDistances.map((d) => {
                const picked = d === distance;
                const done = trials.some((tr) => tr.distanceCm === d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={picked}
                    onClick={() => {
                      setDistance(d);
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
                    {d} cm
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Only the light changes. Everything else in the bar above stays the same.
            </p>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">The plant and the lamp</h2>
              <SimulatedChip />
            </div>

            <div className="mt-2">
              <PhotoBench distanceCm={distance} running={benchRunning} />
            </div>

            <div className="mt-1">
              {!run && (
                <p className="text-[12px] leading-snug text-muted-foreground">
                  Run a trial with the lamp at {distance} cm. The count takes a few seconds on screen;
                  the reading is how many bubbles the plant gave off in {COUNT_SECONDS / 60} minutes.
                </p>
              )}
              {run?.stage === "rule" && (
                <div>
                  <p className="text-[12px] font-medium">Read the rule before you start.</p>
                  <p className="mt-1 text-[12px] leading-snug text-muted-foreground">
                    The lamp has to stand at the distance you chose. What distance does the rule show?
                  </p>
                </div>
              )}
              {run?.stage === "running" && (
                <p className="text-[12px] leading-snug text-muted-foreground">
                  The plant is photosynthesising. Watch the bubbles leave it.
                </p>
              )}
              {run?.stage === "counter" && (
                <p className="text-[12px] leading-snug text-muted-foreground">
                  You stopped the count yourself. Read the counter and type the number of bubbles.
                </p>
              )}
              {run?.stage === "reading" && (
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    Bubbles in {COUNT_SECONDS / 60} minutes
                  </p>
                  <p className="mt-1 text-3xl font-semibold tabular-nums">
                    {run.bubbles}{" "}
                    <span className="text-base font-medium text-muted-foreground">bubbles</span>
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Simulated reading. The table works out the rate per minute from it.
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

            {run?.stage === "rule" && (
              <div className="mt-3 rounded-xl border border-border bg-muted/40 p-3">
                <label htmlFor="rule" className="text-[12px] font-medium">
                  Distance on the rule / cm
                </label>
                <input
                  id="rule"
                  inputMode="numeric"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-border bg-card px-3 text-sm tabular-nums"
                  placeholder="type the number"
                />
                {run.error && <p className="mt-1 text-[11px] text-amber-700">{run.error}</p>}
                <button type="button" className={cx(primaryButton, "mt-2")} onClick={submitInstrument}>
                  Set the lamp
                </button>
              </div>
            )}

            {run?.stage === "counter" && (
              <div className="mt-3 rounded-xl border border-border bg-muted/40 p-3">
                <BubbleCounter bubbles={run.bubbles} />
                <label htmlFor="counter" className="mt-2 block text-[12px] font-medium">
                  Counter reading / bubbles
                </label>
                <input
                  id="counter"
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
              <NotRecordedPanel problems={photoPlanProblems(plan)} plan={plan} onFix={() => fixPlan(photoPlanProblems(plan))} />
            )}

            {planIsFair && (!run || run.stage === "recorded") && (
              <button type="button" className={cx(primaryButton, "mt-3")} onClick={() => startRun()}>
                Run a trial at {distance} cm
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
                Your three counts at {anomaly.distanceCm} cm are{" "}
                {anomaly.others.map((r) => r.bubbles).join(", ")} and{" "}
                <strong>{anomaly.reading.bubbles}</strong> bubbles. The {anomaly.reading.bubbles} does not
                fit the others. You can exclude it and take the mean again, but only if you say why.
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
                <RateTable
                  rows={rows}
                  pending={
                    run && ["rule", "running", "counter", "reading"].includes(run.stage)
                      ? {
                          distanceCm: run.distanceCm,
                          text: run.stage === "reading" ? "waiting for you to record it" : "counting…",
                        }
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
                  <RateGraph rows={rows} plateau={plateau} />
                </div>
              </div>
            </>
          )}

          <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
            <p className="text-[12px] leading-snug">
              <span className="font-semibold">Next: </span>
              {photoNextTask(trials)}
            </p>
          </div>

          <button
            type="button"
            className={primaryButton}
            disabled={!photoCanFinish(trials)}
            onClick={() => setStage("exit")}
          >
            Finish the experiment
          </button>
        </div>
      )}

      {stage === "exit" && (
        <div className="mt-4 space-y-4">
          {exitStep === 0 && (
            <Step label="One question on your own graph">
              <p className="text-[13px] leading-snug">
                {plateau
                  ? `Your rate came out the same at ${plateau.near.distanceCm} cm and ${plateau.far.distanceCm} cm: ${plateau.near.rate} bubbles per minute both times. Why does it not go on rising as the lamp gets closer?`
                  : "Look at the near end of your graph. Why does the rate stop rising as the lamp gets closer?"}
              </p>
              <div className="mt-3 space-y-2">
                {PLATEAU_OPTIONS.map((o) => (
                  <VariableCard
                    key={o.id}
                    label={o.label}
                    selected={ownAnswer === o.id}
                    onSelect={() => setOwnAnswer(o.id)}
                  />
                ))}
              </div>
              {plateauAnswer && (
                <p
                  className={cx(
                    "mt-3 rounded-lg px-3 py-2 text-[12px] leading-snug",
                    plateauAnswer.correct ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"
                  )}
                >
                  {plateauAnswer.correct
                    ? "Yes. Once light stops holding the rate back, something else does: the plant cannot go faster until the carbon dioxide concentration or the temperature allows it. That level stretch is called a limiting factor."
                    : `Not quite. Bubbles were still coming, so the plant was still photosynthesising. The rate stopped rising because something other than light is now holding it back: the carbon dioxide concentration or the temperature.`}
                </p>
              )}
              <button
                type="button"
                className={cx(primaryButton, "mt-3")}
                disabled={!plateauAnswer}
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
                  bank, {PHOTO_EXPERIMENT.bankQuestionCode}.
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
                  {plateau
                    ? `Your rate was ${plateau.near.rate} bubbles per minute at ${plateau.near.distanceCm} cm and again at ${plateau.far.distanceCm} cm, and it fell away as the lamp moved back. Close in, light is not the factor holding the plant back; further out, it is.`
                    : "Your graph shows the rate falling as the lamp moved back: light was the factor holding the plant back."}
                </p>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[13px] leading-snug">
                  <li>One variable changed, one measured, the rest held constant.</li>
                  <li>The count is not the rate: dividing by three minutes gives bubbles per minute.</li>
                  <li>A repeat that does not fit the others is excluded, with a reason, and the mean is taken again.</li>
                  <li>The unit belongs in the column heading, not in the cell.</li>
                  <li>Where the curve goes level, another factor has taken over as the limiting one.</li>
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
                    setPlan({ independent: "", dependent: "", constant: [], distances: [] });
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
  const feature = useFeature("photosynthesis_lab");
  if (profileLoading || feature.loading) return null;
  if (!feature.visible) return <ExperimentClosed />;
  return <ExperimentPhotosynthesis />;
}
