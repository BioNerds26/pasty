// src/pages/ExperimentFoodTests.jsx
//
// The food tests lab: four samples and a water control, four reagents, and a grid whose last column is
// the conclusion. Every row records two colours, before and after the reagent acts, because the
// colour that does not change is evidence too.
//
// This is the lab that is not a graph. The student's work is choosing a test, reading a colour, and
// saying what the colour means, which is what the paper's food-test questions actually ask. The
// samples are named by letter so he reads evidence rather than recognising a food, and the summary
// at the bottom is built only from the tests he ran: a sample he never tested is "not tested", not
// "contains nothing".
//
// The same opening as the other labs: one unmarked prediction (one tap, three options), Dodo's
// 80-second hook with a skip, then the bench, then one real Paper 6 question. The explanation film
// unlocks after the fourth reading. Every colour on the page is the mark scheme's own word.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Flame } from "lucide-react";

import InTestingBadge from "../components/InTestingBadge";
import DodoSlot from "../components/experiment/DodoSlot";
import FoodTestBench, { colourHex } from "../components/experiment/FoodTestBench";
import FoodTestGrid from "../components/experiment/FoodTestGrid";
import LabAnswerQuestion from "../components/experiment/LabAnswerQuestion";
import LabBenchBackdrop from "../components/experiment/LabBenchBackdrop";
import LabPrediction from "../components/experiment/LabPrediction";
import { LabHeader } from "../components/experiment/LabKit";
import { FOOD_LAB } from "../features/defs/foodTestsLab";
import { useAuth } from "../lib/auth";
import { useFeature } from "../lib/features";
import { hasRunLab, markLabRun } from "../lib/labProgress";
import { predictionFor, predictionLine } from "../lib/labPrediction";
import { explanationFor, scriptFor } from "../lib/labScript";
import {
  FOOD_EXPERIMENT,
  SAMPLES,
  SAMPLE_TRUTH,
  TESTS,
  controlClean,
  controlComplete,
  controlCount,
  controlRan,
  colourChoices,
  colourFor,
  conclusionFor,
  enoughForQuestion,
  findingsFor,
  gridRows,
  testById,
} from "../lib/foodTests";
import { cx } from "../lib/utils";

const WORK_MS = 2200;
const HEAT_MS = 3200;
const LAB_KEY = "food_tests_lab";

const primaryButton =
  "tap inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";
const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-medium text-foreground transition hover:bg-muted";

export default function ExperimentFoodTests() {
  const { user } = useAuth();
  const [stage, setStage] = useState("predict");
  const [predictionChoice, setPredictionChoice] = useState(null);
  const [testId, setTestId] = useState(TESTS[0].id);
  const [sampleId, setSampleId] = useState(SAMPLES[0].id);
  const [results, setResults] = useState([]);
  const [run, setRun] = useState(null);
  const [tapped, setTapped] = useState(null);
  const [bankResult, setBankResult] = useState(null);
  const [draft, setDraft] = useState({});
  const [explanationDismissed, setExplanationDismissed] = useState(false);
  const [hookOpen, setHookOpen] = useState(false);
  const resultId = useRef(0);

  const test = testById(testId);
  const rows = useMemo(() => gridRows(results), [results]);
  const readyForQuestion = enoughForQuestion(results);
  const unlocked = hasRunLab(LAB_KEY) || results.length > 0;

  useEffect(() => {
    if (results.length > 0) markLabRun(LAB_KEY);
  }, [results.length]);

  const record = useCallback((r) => {
    resultId.current += 1;
    setResults((list) => [
      ...list,
      {
        id: `f${resultId.current}`,
        sampleId: r.sampleId,
        testId: r.testId,
        before: testById(r.testId)?.before ?? "",
        colour: r.colour,
      },
    ]);
  }, []);

  // One tap on a sample runs the chosen test on it. The colour question comes once, on the first
  // test; every test after that records itself.
  const startRun = useCallback(
    (atSample) => {
      setSampleId(atSample);
      setTapped(null);
      setRun({
        testId,
        sampleId: atSample,
        colour: colourFor(atSample, testId),
        stage: "working",
        askColour: results.length === 0,
      });
    },
    [testId, results.length]
  );

  useEffect(() => {
    if (run?.stage !== "working") return undefined;
    const wait = testById(run.testId)?.needsHeat ? HEAT_MS : WORK_MS;
    const timer = setTimeout(() => {
      setRun((r) => {
        if (!r || r.stage !== "working") return r;
        if (r.askColour) return { ...r, stage: "reading" };
        record(r);
        return { ...r, stage: "recorded" };
      });
    }, wait);
    return () => clearTimeout(timer);
  }, [run?.stage, run?.testId, record]);

  const tapColour = useCallback(
    (colour) => {
      if (!run || run.stage !== "reading") return;
      if (colour !== run.colour) {
        setTapped({
          colour,
          hint: `The tube went ${run.colour}. You tapped ${colour}: look at the tube, not at the reagent bottle.`,
        });
        return;
      }
      record(run);
      setTapped(null);
      setRun({ ...run, stage: "recorded" });
    },
    [run, record]
  );

  const working = run?.stage === "working" || run?.stage === "reading";
  const reading = run?.stage === "reading";
  const choices = reading ? colourChoices(run.testId) : [];
  const shownColour = run?.stage === "recorded" || reading ? run.colour : null;
  const findings = SAMPLES.map((s) => ({ ...s, ...findingsFor(results, s.id) }));

  return (
    <div className="mx-auto w-full max-w-xl">
      <LabHeader
        title="Food tests"
        constants={[
          { id: "vol", label: "Sample", value: "2 cm³" },
          { id: "reagent", label: "Reagent", value: "3 drops" },
          { id: "bath", label: "Bath", value: "60-80 °C" },
        ]}
      />

      {stage === "predict" && (
        <LabPrediction
          prediction={predictionFor(LAB_KEY)}
          onChoose={(choiceIndex) => {
            setPredictionChoice(choiceIndex);
            setStage("hook");
          }}
        />
      )}
      {stage === "predict" && <LabBenchBackdrop labKey={LAB_KEY} className="mt-6" />}

      {stage === "hook" && (
        <DodoSlot script={scriptFor(LAB_KEY)} unlocked={unlocked} onContinue={() => setStage("bench")} />
      )}
      {stage === "hook" && <LabBenchBackdrop labKey={LAB_KEY} className="mt-6" />}

      {stage === "bench" && (
        <div className="mt-3 space-y-3">
          <div className="rounded-2xl border border-border/60 bg-card p-3">
            <FoodTestBench
              test={testById(run?.testId ?? testId)}
              sample={run?.sampleId ?? sampleId}
              colour={shownColour}
              running={working}
              heating={Boolean(testById(run?.testId ?? testId)?.needsHeat) && working}
            />

            <p className="mt-1 text-[12px] leading-snug text-foreground">
              You are testing each sample for starch, reducing sugar, protein and lipid, and saying what
              each colour means.
            </p>

            {(!run || run?.stage === "recorded") && (
              <>
                <p className="mt-2.5 text-[12px] font-medium">1. Choose the test.</p>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {TESTS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTestId(t.id)}
                      className={cx(
                        "h-10 rounded-xl border px-2 text-[13px] font-medium transition",
                        t.id === testId
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-foreground hover:border-primary/60"
                      )}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>

                <p className="mt-2.5 text-[12px] font-medium">
                  2. Choose the sample to test with {test?.reagent}.
                </p>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                  Sample E is distilled water: the control. It holds no food, so the colour the reagent
                  gives on E is the colour the reagent gives on its own.
                </p>
                {test?.needsHeat && (
                  <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Flame className="size-3" aria-hidden="true" /> This test needs the water bath.
                  </p>
                )}
                <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                  {SAMPLES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => startRun(s.id)}
                      className="h-11 rounded-xl border border-border bg-card text-sm font-semibold transition hover:border-primary/60"
                    >
                      {s.id}
                    </button>
                  ))}
                </div>
              </>
            )}

            {working && (
              <p className="mt-2 text-[12px] leading-snug text-muted-foreground">
                {testById(run.testId)?.needsHeat
                  ? "The tube is in the water bath. Watch the colour."
                  : "The reagent is in. Watch the colour."}
              </p>
            )}

            {reading && (
              <div className="mt-2 rounded-xl border border-border bg-muted/40 p-2.5">
                <p className="text-center text-[12px] font-medium">What colour do you see?</p>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {choices.map((colour) => (
                    <button
                      key={colour}
                      type="button"
                      onClick={() => tapColour(colour)}
                      className={cx(
                        "flex h-11 items-center justify-center gap-2 rounded-xl border text-[13px] font-medium transition",
                        tapped?.colour === colour
                          ? "border-amber-500 bg-amber-50 text-amber-900"
                          : "border-border bg-card text-foreground hover:border-primary/60"
                      )}
                    >
                      <span
                        className="size-3.5 shrink-0 rounded-full border border-border"
                        style={{ backgroundColor: colourHex(colour) }}
                        aria-hidden="true"
                      />
                      {colour}
                    </button>
                  ))}
                </div>
                {tapped && (
                  <div className="mt-1.5 rounded-xl border border-amber-400/70 bg-amber-50 px-2.5 py-2">
                    <p className="text-[12px] leading-snug text-amber-900">{tapped.hint}</p>
                    <button
                      type="button"
                      onClick={() => tapColour(run.colour)}
                      className="mt-1.5 inline-flex h-9 items-center rounded-lg bg-amber-600 px-3 text-[13px] font-semibold text-white"
                    >
                      Tap {run.colour}
                    </button>
                  </div>
                )}
              </div>
            )}

            {run?.stage === "recorded" && (
              <p className="mt-2 text-[12px] font-medium text-emerald-700">
                Recorded: sample {run.sampleId} with {testById(run.testId)?.name} gave {run.colour} —{" "}
                {conclusionFor(run.testId, run.colour)}.
              </p>
            )}
          </div>

          <div>
            <h2 className="mb-1.5 text-sm font-semibold">Your results</h2>
            <FoodTestGrid rows={rows} />
          </div>

          {results.length > 0 && (
            <div className="rounded-xl border border-border/60 bg-card p-3">
              <h2 className="text-sm font-semibold">What your results say</h2>
              <ul className="mt-1.5 space-y-1 text-[12px] leading-snug">
                {findings.map((f) => {
                  const found = [
                    f.starch && "starch",
                    f.sugar && "reducing sugar",
                    f.protein && "protein",
                    f.lipid && "lipid",
                  ].filter(Boolean);
                  return (
                    <li key={f.id}>
                      <span className="font-semibold">Sample {f.id}:</span>{" "}
                      {f.tested === 0
                        ? "not tested yet"
                        : found.length
                          ? `contains ${found.join(", ")}`
                          : f.control
                            ? "no nutrient, as it should be: this is the control"
                            : "none of the four found so far"}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                This is built only from the tests you ran. A sample you have not tested is not a sample
                that contains nothing.
              </p>
              {controlRan(results) && (
                <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                  {!controlComplete(results)
                    ? `Your control has been run with ${controlCount(results)} of ${TESTS.length} reagents so far. The control only speaks for a reagent it was run with.`
                    : controlClean(results)
                      ? "Your control held: all four reagents gave their own colour on water and nothing more, so the colours on the other samples came from the samples."
                      : "One of the control tests did not give the reagent's own colour. Check that reading: a colour on water means something else was in the tube."}
                </p>
              )}
            </div>
          )}

          {results.length > 0 && !explanationDismissed && (
            <DodoSlot
              variant="explanation"
              ran={unlocked}
              script={explanationFor(LAB_KEY)}
              onContinue={() => setExplanationDismissed(true)}
            />
          )}

          {results.length > 0 && (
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
                  script={scriptFor(LAB_KEY)}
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
            onClick={() => setStage("question")}
          >
            One question from the paper <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {stage === "question" && (
        <div className="mt-3 space-y-3">
          <LabAnswerQuestion
            anchor={FOOD_EXPERIMENT.anchor}
            userId={user?.id ?? null}
            onMarked={setBankResult}
            draft={draft}
            onDraft={(patch) => setDraft((d) => ({ ...d, ...patch }))}
          />

          {bankResult && (
            <div className="rounded-2xl border border-border/60 bg-card p-4">
              {predictionLine(LAB_KEY, predictionChoice) && (
                <p dir="rtl" lang="ar" className="mb-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-right text-[12px] leading-snug">
                  {predictionLine(LAB_KEY, predictionChoice)}
                </p>
              )}
              <p className="text-[13px] leading-snug text-muted-foreground">
                Your grid said the same thing the paper wants: the reagent decides what you are testing
                for, and the colour decides whether it is there.
              </p>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Every colour in this experiment was simulated, not measured in a lab.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to="/dashboard" className={quietButton}>
                  Back to the dashboard
                </Link>
                <button type="button" className={quietButton} onClick={() => setStage("predict")}>
                  Run it again
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="mt-6 flex justify-center">
        <InTestingBadge />
      </div>
    </div>
  );
}

// The page a student gets while the experiment is closed. It says nothing about the lab itself, so
// nothing is promised before it is ready.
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

// The route's guard: Admin -> Switches decides who sees this lab.
export function ExperimentFoodTestsRoute() {
  const { profileLoading } = useAuth();
  const feature = useFeature(FOOD_LAB.key);
  if (profileLoading || feature.loading) return null;
  if (!feature.visible) return <ExperimentClosed />;
  return <ExperimentFoodTests />;
}
