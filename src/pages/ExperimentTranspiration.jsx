// src/pages/ExperimentTranspiration.jsx
//
// The transpiration lab: a potometer, a fan at five wind speeds, the air bubble timed along a ruler,
// and the rate of water uptake that comes out of it.
//
// The same opening as the other labs: one unmarked prediction (one tap, three options), Dodo's
// 80-second hook with a skip, then the bench, then one real Paper 6 question. The explanation film
// unlocks after the first reading.
//
// What this experiment adds to the kit: a scale read in millimetres, a rate derived from a distance
// and a fixed time, a value read off the student's own graph, and one reading that falls where the
// pattern says it should rise. That last one is the lesson: a reading that breaks the pattern is not
// automatically a mistake, and the student decides whether to keep it, with the table showing what he
// decided.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Wind } from "lucide-react";

import InTestingBadge from "../components/InTestingBadge";
import DodoSlot from "../components/experiment/DodoSlot";
import LabAnswerQuestion from "../components/experiment/LabAnswerQuestion";
import LabBenchBackdrop from "../components/experiment/LabBenchBackdrop";
import LabPrediction from "../components/experiment/LabPrediction";
import PotometerBench from "../components/experiment/PotometerBench";
import TranspirationTable from "../components/experiment/TranspirationTable";
import WindGraph from "../components/experiment/WindGraph";
import { LabHeader } from "../components/experiment/LabKit";
import { TRANSPIRATION_LAB } from "../features/defs/transpirationLab";
import { useAuth } from "../lib/auth";
import { useFeature } from "../lib/features";
import { hasRunLab, markLabRun } from "../lib/labProgress";
import { predictionFor, predictionLine } from "../lib/labPrediction";
import { explanationFor, scriptFor } from "../lib/labScript";
import {
  TRANSPIRATION_CONSTANTS,
  TRANSPIRATION_EXPERIMENT,
  WIND_SPEEDS,
  WHAT_YOU_DO,
  WHY_IT_IS_FAIR,
  distanceDisplay,
  enoughForQuestion,
  estimateAt,
  estimateChoices,
  estimateLine,
  fallLine,
  fallsAtEnd,
  keptRows,
  readingFor,
  rulerChoices,
  rulerHint,
  tableRows,
} from "../lib/transpiration";
import { cx } from "../lib/utils";

const RUN_MS = 2600;
const LAB_KEY = "transpiration_lab";
const ESTIMATE_SPEED = 15;

const primaryButton =
  "tap inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";
const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-medium text-foreground transition hover:bg-muted";

export default function ExperimentTranspiration() {
  const { user } = useAuth();
  const [stage, setStage] = useState("predict");
  const [predictionChoice, setPredictionChoice] = useState(null);
  const [speed, setSpeed] = useState(WIND_SPEEDS[0]);
  const [readings, setReadings] = useState([]);
  const [run, setRun] = useState(null);
  const [tapped, setTapped] = useState(null);
  const [estimateChoice, setEstimateChoice] = useState(null);
  const [estimateWrong, setEstimateWrong] = useState(null);
  const [bankResult, setBankResult] = useState(null);
  const [draft, setDraft] = useState({});
  const [explanationDismissed, setExplanationDismissed] = useState(false);
  const [hookOpen, setHookOpen] = useState(false);
  const readingId = useRef(0);

  const rows = useMemo(() => tableRows(readings), [readings]);
  const kept = keptRows(rows);
  const truth = useMemo(() => (kept.length >= 2 ? estimateAt(rows, ESTIMATE_SPEED) : null), [rows, kept.length]);
  const fallText = useMemo(() => fallLine(rows), [rows]);
  const estimateText = estimateChoice !== null ? estimateLine(rows, ESTIMATE_SPEED) : "";
  const readyForQuestion = enoughForQuestion(readings);
  const unlocked = hasRunLab(LAB_KEY) || readings.length > 0;

  useEffect(() => {
    if (readings.length > 0) markLabRun(LAB_KEY);
  }, [readings.length]);

  const record = useCallback((r) => {
    readingId.current += 1;
    setReadings((list) => [
      ...list,
      {
        id: `t${readingId.current}`,
        speed: r.speed,
        distance: r.distance,
        minutes: r.minutes,
        excluded: false,
      },
    ]);
  }, []);

  // Keeping or leaving out the reading that does not fit is the student's decision, and the page
  // never takes it for him.
  const toggleExclude = useCallback((id) => {
    setReadings((list) => list.map((r) => (r.id === id ? { ...r, excluded: !r.excluded } : r)));
  }, []);

  // One tap on a wind speed runs that reading. The ruler question comes once, on the very first run;
  // every run after that records itself.
  const startRun = useCallback(
    (atSpeed) => {
      const reading = readingFor(atSpeed);
      setSpeed(atSpeed);
      setTapped(null);
      setRun({
        speed: atSpeed,
        distance: reading.distance,
        minutes: reading.minutes,
        stage: "timing",
        askReading: readings.length === 0,
      });
    },
    [readings.length]
  );

  useEffect(() => {
    if (run?.stage !== "timing") return undefined;
    const timer = setTimeout(() => {
      setRun((r) => {
        if (!r || r.stage !== "timing") return r;
        if (r.askReading) return { ...r, stage: "reading" };
        record(r);
        return { ...r, stage: "recorded" };
      });
    }, RUN_MS);
    return () => clearTimeout(timer);
  }, [run?.stage, record]);

  const tapDistance = useCallback(
    (value) => {
      if (!run || run.stage !== "reading") return;
      if (value !== run.distance) {
        setTapped({ value, hint: rulerHint(run.distance, value) });
        return;
      }
      record(run);
      setTapped(null);
      setRun({ ...run, stage: "recorded" });
    },
    [run, record]
  );

  const timing = run?.stage === "timing" || run?.stage === "reading";
  const reading = run?.stage === "reading";
  const options = reading ? rulerChoices(run.distance) : [];
  const shownDistance = reading || run?.stage === "recorded" ? run.distance : null;
  const estimateOptions = kept.length >= 2 ? estimateChoices(truth) : [];

  return (
    <div className="mx-auto w-full max-w-xl">
      <LabHeader title="Transpiration and wind" constants={TRANSPIRATION_CONSTANTS} />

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
            <PotometerBench
              speed={run?.speed ?? speed}
              distance={shownDistance}
              running={timing}
            />

            <p className="mt-1 text-[12px] leading-snug text-foreground">{WHAT_YOU_DO}</p>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{WHY_IT_IS_FAIR}</p>

            {(!run || run?.stage === "recorded") && (
              <>
                <p className="mt-2.5 text-[12px] font-medium">
                  Set the fan, then time the bubble for five minutes.
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {WIND_SPEEDS.map((value) => {
                    const done = readings.some((r) => r.speed === value);
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => startRun(value)}
                        className={cx(
                          "h-10 min-w-[62px] rounded-xl border px-2 text-sm font-semibold tabular-nums transition",
                          value === speed
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:border-primary/60",
                          value !== speed && done && "border-emerald-400/70 text-emerald-800"
                        )}
                      >
                        {value}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Wind className="size-3" aria-hidden="true" /> Wind speed in km per hour. The fan is at{" "}
                  {speed} km/h.
                </p>
              </>
            )}

            {run?.stage === "timing" && (
              <p className="mt-2 text-[12px] leading-snug text-muted-foreground">
                The fan is on and the stopwatch is running. Water is leaving the leaves, so water is
                drawn up the stem and the bubble travels along the tubing.
              </p>
            )}

            {reading && (
              <div className="mt-2 rounded-xl border border-border bg-muted/40 p-2.5">
                <p className="text-center text-[12px] font-medium">How far did the bubble move?</p>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {options.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => tapDistance(value)}
                      className={cx(
                        "h-11 rounded-xl border text-sm font-semibold tabular-nums transition",
                        tapped?.value === value
                          ? "border-amber-500 bg-amber-50 text-amber-900"
                          : "border-border bg-card text-foreground hover:border-primary/60"
                      )}
                    >
                      {distanceDisplay(value)}
                    </button>
                  ))}
                </div>
                {tapped && (
                  <div className="mt-1.5 rounded-xl border border-amber-400/70 bg-amber-50 px-2.5 py-2">
                    <p className="text-[12px] leading-snug text-amber-900">{tapped.hint}</p>
                    <button
                      type="button"
                      onClick={() => tapDistance(run.distance)}
                      className="mt-1.5 inline-flex h-9 items-center rounded-lg bg-amber-600 px-3 text-[13px] font-semibold text-white"
                    >
                      Tap {distanceDisplay(run.distance)}
                    </button>
                  </div>
                )}
                <p className="mt-1 text-[10px] text-muted-foreground">
                  The ruler is on the tubing, and the bubble started at zero.
                </p>
              </div>
            )}

            {run?.stage === "recorded" && (
              <p className="mt-2 text-[12px] font-medium text-emerald-700">
                Recorded: {distanceDisplay(run.distance)} at {run.speed} km/h. The table and the graph
                have it.
              </p>
            )}
          </div>

          <div>
            <h2 className="mb-1.5 text-sm font-semibold">Your results</h2>
            <TranspirationTable
              rows={rows}
              pending={timing ? { speed: run.speed, text: "timing…" } : null}
              onToggleExclude={toggleExclude}
            />
          </div>

          <div>
            <h2 className="mb-1.5 text-sm font-semibold">Your graph</h2>
            <div className="rounded-xl border border-border bg-card p-2">
              <WindGraph
                rows={rows}
                estimate={estimateChoice !== null ? truth : null}
                estimateAtSpeed={ESTIMATE_SPEED}
              />
            </div>

            {kept.length >= 2 && estimateChoice === null && (
              <div className="mt-2 rounded-xl border border-border bg-muted/40 p-2.5">
                <p className="text-[12px] font-medium">
                  Read your own graph: what distance would you expect at {ESTIMATE_SPEED} km/h?
                </p>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {estimateOptions.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        if (value === truth) {
                          setEstimateChoice(value);
                          setEstimateWrong(null);
                        } else {
                          setEstimateWrong(value);
                        }
                      }}
                      className={cx(
                        "h-11 rounded-xl border text-sm font-semibold tabular-nums transition",
                        estimateWrong === value
                          ? "border-amber-500 bg-amber-50 text-amber-900"
                          : "border-border bg-card text-foreground hover:border-primary/60"
                      )}
                    >
                      {distanceDisplay(value)}
                    </button>
                  ))}
                </div>
                {estimateWrong !== null && (
                  <p className="mt-1.5 text-[11px] leading-snug text-amber-900">
                    Not that one. Go up from {ESTIMATE_SPEED} on the wind axis to your line, then across to
                    the distance axis, and read the scale there.
                  </p>
                )}
              </div>
            )}

            {estimateText && (
              <p className="mt-2 rounded-xl border border-emerald-300/70 bg-emerald-50 px-3 py-2 text-[12px] leading-snug text-emerald-900">
                {estimateText}
              </p>
            )}

            {fallText && (
              <p className="mt-2 rounded-xl border border-border bg-card px-3 py-2 text-[12px] leading-snug text-muted-foreground">
                {fallText}
              </p>
            )}
          </div>

          {readings.length > 0 && !explanationDismissed && (
            <DodoSlot
              variant="explanation"
              ran={unlocked}
              script={explanationFor(LAB_KEY)}
              onContinue={() => setExplanationDismissed(true)}
            />
          )}

          {readings.length > 0 && (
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
            anchor={TRANSPIRATION_EXPERIMENT.anchor}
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
                Your graph said the same thing the paper wants: more wind moves the bubble further, up to
                a point, and then the line turns down.
              </p>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Every reading in this experiment was simulated, not measured in a lab.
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
export function ExperimentTranspirationRoute() {
  const { profileLoading } = useAuth();
  const feature = useFeature(TRANSPIRATION_LAB.key);
  if (profileLoading || feature.loading) return null;
  if (!feature.visible) return <ExperimentClosed />;
  return <ExperimentTranspiration />;
}
