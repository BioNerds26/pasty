// src/pages/ExperimentPhotosynthesis.jsx
//
// The second live experiment: photosynthesis and light, Paper 6 style, one page, phone first.
//
// The shape the owner asked for: the experiment teaches, it does not quiz. One screen, the bench on
// it, two sentences saying what changes, what is measured and why that is a fair test. Tapping a
// distance runs that trial, so one trial is one tap. The read-the-counter question is asked once, on
// the first trial. When the rate stops rising the graph names the plateau and the bench shows what
// has taken over as the limiting factor. One question closes it: the real paper's.
//
// The experiment is 0610/62 Oct/Nov 2020 Q2(b): an aquatic plant, a lamp at different distances, the
// bubbles of oxygen counted in three minutes, and the rate given per minute. The simulated readings
// are that paper's own table.
//
// Every number on this page is simulated, and the page says so once.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import LabAnswerQuestion from "../components/experiment/LabAnswerQuestion";
import LabPrediction from "../components/experiment/LabPrediction";
import DodoSlot from "../components/experiment/DodoSlot";
import LabBenchBackdrop from "../components/experiment/LabBenchBackdrop";
import LimitingFactorScene from "../components/experiment/LimitingFactorScene";
import LeafCrossSection from "../components/experiment/LeafCrossSection";
import RateGraph from "../components/experiment/RateGraph";
import RateTable from "../components/experiment/RateTable";
import { ShowMeBar, ShowMeHowButton, useShowMeHow } from "../components/experiment/ShowMeHow";
import { BubbleCounter, PhotoBench } from "../components/experiment/PhotoBench";
import { LabHeader } from "../components/experiment/LabKit";
import InTestingBadge from "../components/InTestingBadge";
import { useAuth } from "../lib/auth";
import { PHOTOSYNTHESIS_LAB } from "../features/defs/photosynthesisLab";
import { predictionFor, predictionLine } from "../lib/labPrediction";
import { explanationFor, scriptFor } from "../lib/labScript";
import { hasRunLab, markLabRun } from "../lib/labProgress";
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

const RUN_MS = 2600;

const primaryButton =
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50";
const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-medium text-foreground transition hover:bg-muted";

const noop = () => {};

export default function ExperimentPhotosynthesis() {
  const { user } = useAuth();
  // The same opening beat as the enzyme lab: one unmarked guess, then Dodo, then the bench.
  const [stage, setStage] = useState("predict");
  const [predictionChoice, setPredictionChoice] = useState(null);
  const [distance, setDistance] = useState(DISTANCES[0]);
  const [trials, setTrials] = useState([]);
  const [run, setRun] = useState(null);
  const [tapped, setTapped] = useState(null);
  const [bankResult, setBankResult] = useState(null);
  const [draft, setDraft] = useState({});
  // The explanation film is the second slot: it exists after the first run, and the same skip
  // button puts it away.
  const [explanationDismissed, setExplanationDismissed] = useState(false);
  // The hook stays reusable after the run, as it does in the enzyme lab.
  const [hookOpen, setHookOpen] = useState(false);
  const trialId = useRef(0);

  const rows = useMemo(() => photoTableRows(trials), [trials]);
  const plateau = useMemo(() => plateauOf(trials), [trials]);
  const plateauLine = photoPlateauLine(plateau);
  const readyForQuestion = enoughForQuestion(trials);

  const record = useCallback((r) => {
    trialId.current += 1;
    setTrials((list) => [
      ...list,
      { id: `t${trialId.current}`, distanceCm: r.distanceCm, attempt: r.attempt, bubbles: r.bubbles },
    ]);
  }, []);

  // One tap on a distance runs that trial. The read-the-counter question comes once, on the very
  // first reading; every trial after that records itself.
  const startRun = useCallback(
    (atDistance) => {
      const attempt = trials.filter((t) => t.distanceCm === atDistance).length + 1;
      const reading = photoReadingFor(atDistance, attempt);
      setDistance(atDistance);
      setTapped(null);
      setRun({
        distanceCm: atDistance,
        attempt,
        bubbles: reading.bubbles,
        stage: "running",
        askReading: trials.length === 0,
      });
    },
    [trials]
  );

  useEffect(() => {
    if (run?.stage !== "running") return undefined;
    const timer = setTimeout(() => {
      setRun((r) => {
        if (!r || r.stage !== "running") return r;
        if (r.askReading) return { ...r, stage: "reading" };
        record(r);
        return { ...r, stage: "recorded" };
      });
    }, RUN_MS);
    return () => clearTimeout(timer);
  }, [run?.stage, record]);

  const tapCount = useCallback(
    (value) => {
      if (!run || run.stage !== "reading") return;
      if (value !== run.bubbles) {
        setTapped({ value, hint: photoCounterHint(run.bubbles, value) });
        return;
      }
      record(run);
      setTapped(null);
      setRun({ ...run, stage: "recorded" });
    },
    [run, record]
  );

  // "Show me how" is optional: it runs the first trial and taps the counter for him.
  const runRef = useRef(run);
  runRef.current = run;
  const showMe = useShowMeHow([
    {
      why: "Tap 80 cm. That is one tap: the lamp moves, the trial runs and the counter does the counting.",
      run: () => {
        setStage("bench");
        startRun(DISTANCES[0]);
      },
    },
    {
      why: "The counter stopped on 312, so that is the number to tap. After this the readings record themselves.",
      run: () => {
        setTimeout(() => {
          const current = runRef.current;
          if (current?.stage === "reading") tapCount(current.bubbles);
        }, 2600);
      },
    },
    {
      why: "Now tap 100 cm. The rate comes out the same, and the graph says why: something else is limiting.",
      run: () => {
        setStage("bench");
        setRun(null);
        setTimeout(() => startRun(DISTANCES[1]), 300);
      },
    },
  ]);


  // The full script opens once he has run the bench at least once, on this device.
  const unlocked = hasRunLab("photosynthesis_lab") || rows.length > 0;
  useEffect(() => {
    if (rows.length > 0) markLabRun("photosynthesis_lab");
  }, [rows.length]);

  const running = run?.stage === "running";
  const reading = run?.stage === "reading";
  const options = reading ? photoCounterChoices(run.bubbles) : [];

  return (
    <div className="mx-auto w-full max-w-xl">
      <ShowMeBar
        running={showMe.running}
        index={showMe.index}
        total={showMe.total}
        why={showMe.current?.why}
        onStop={showMe.stop}
      />

      <LabHeader title="Photosynthesis and light" constants={PHOTO_CONSTANTS} />

      {stage === "predict" && (
        <LabPrediction
          prediction={predictionFor("photosynthesis_lab")}
          onChoose={(choiceIndex) => {
            setPredictionChoice(choiceIndex);
            setStage("hook");
          }}
        />
      )}
      {stage === "predict" && <LabBenchBackdrop labKey="photosynthesis_lab" className="mt-6" />}

      {stage === "hook" && (
        <DodoSlot script={scriptFor("photosynthesis_lab")}
          unlocked={unlocked} onContinue={() => setStage("bench")} />
      )}
      {stage === "hook" && <LabBenchBackdrop labKey="photosynthesis_lab" className="mt-6" />}

      {stage === "bench" && (
        <div className="mt-3 space-y-3">
          <div className="rounded-2xl border border-border/60 bg-card p-3">
            <PhotoBench distanceCm={run?.distanceCm ?? distance} running={running} />

            <p className="mt-1 text-[12px] leading-snug text-foreground">{WHAT_YOU_DO}</p>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{WHY_IT_IS_FAIR}</p>

            {(!run || run?.stage === "recorded") && (
              <>
                <p className="mt-2.5 text-[12px] font-medium">
                  Tap a distance to run that trial. The lamp is at {distance} cm.
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {DISTANCES.map((d) => {
                    const done = trials.some((t) => t.distanceCm === d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => startRun(d)}
                        className={cx(
                          "h-10 min-w-[58px] rounded-xl border px-2 text-sm font-semibold tabular-nums transition",
                          d === distance
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:border-primary/60",
                          d !== distance && done && "border-emerald-400/70 text-emerald-800"
                        )}
                      >
                        {d} cm
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {running && (
              <p className="mt-2 text-[12px] leading-snug text-muted-foreground">
                The plant is photosynthesising. Watch the bubbles leave it.
              </p>
            )}

            {reading && (
              <div className="mt-2 rounded-xl border border-border bg-muted/40 p-2.5">
                <BubbleCounter bubbles={run.bubbles} size={190} />
                <p className="mt-1 text-center text-[12px] font-medium">Which number did you read?</p>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {options.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => tapCount(value)}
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
                      onClick={() => tapCount(run.bubbles)}
                      className="mt-1.5 inline-flex h-9 items-center rounded-lg bg-amber-600 px-3 text-[13px] font-semibold text-white"
                    >
                      Tap {run.bubbles}
                    </button>
                  </div>
                )}
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Counting the bubbles for {COUNT_SECONDS / 60} minutes.
                </p>
              </div>
            )}

            {run?.stage === "recorded" && (
              <div className="mt-2">
                <p className="text-[12px] font-medium text-emerald-700">
                  Recorded: {run.bubbles} bubbles at {run.distanceCm} cm. The table and the graph have it.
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
            <RateTable
              rows={rows}
              pending={running ? { distanceCm: run.distanceCm, text: "counting…" } : null}
              excludeId={null}
              onExclude={noop}
              onRestore={noop}
            />
          </div>

          <div>
            <h2 className="mb-1.5 text-sm font-semibold">Your graph</h2>
            <div className="rounded-xl border border-border bg-card p-2">
              <RateGraph rows={rows} plateau={plateau} />
            </div>
            {plateauLine && (
              <div className="mt-2 rounded-xl border border-emerald-300/70 bg-emerald-50 p-2.5">
                <p className="text-[12px] leading-snug text-emerald-900">{plateauLine}</p>
                <div className="mt-1">
                  <LimitingFactorScene limited />
                </div>
                {/* The step between counting bubbles and knowing why light matters: the bubbles are
                    this drawing's output. Shown once the plateau appears, when the question is live. */}
                <div className="mt-2 rounded-xl border border-border/60 bg-white p-2">
                  <p className="text-[11px] leading-snug text-muted-foreground">
                    What is doing the counting: the chloroplasts in the top layer of the leaf. The
                    bubbles you counted are what comes out of the stoma at the bottom.
                  </p>
                  <LeafCrossSection className="mt-1" />
                </div>
              </div>
            )}
          </div>

          {trials.length > 0 && !explanationDismissed && (
            <DodoSlot
              variant="explanation"
              ran={unlocked}
              script={explanationFor("photosynthesis_lab")}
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
                  script={scriptFor("photosynthesis_lab")}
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
            One question from the paper
          </button>
        </div>
      )}

      {stage === "question" && (
        <div className="mt-3 space-y-3">
          <LabAnswerQuestion
            anchor={PHOTO_EXPERIMENT.anchor}
            userId={user?.id ?? null}
            onMarked={setBankResult}
            draft={draft}
            onDraft={(patch) => setDraft((d) => ({ ...d, ...patch }))}
          />

          {bankResult && (
            <div className="rounded-2xl border border-border/60 bg-card p-4">
              {predictionLine("photosynthesis_lab", predictionChoice) && (
                <p className="mb-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-[12px] leading-snug">
                  {predictionLine("photosynthesis_lab", predictionChoice)}
                </p>
              )}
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
export function ExperimentPhotosynthesisRoute() {
  const { profileLoading } = useAuth();
  const feature = useFeature(PHOTOSYNTHESIS_LAB.key);
  if (profileLoading || feature.loading) return null;
  if (!feature.visible) return <ExperimentClosed />;
  return <ExperimentPhotosynthesis />;
}
