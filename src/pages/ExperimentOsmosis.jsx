// src/pages/ExperimentOsmosis.jsx
//
// The osmosis lab: six sucrose concentrations, a potato cylinder weighed before and after, and the
// percentage change that the paper marks.
//
// The shape is the one the two existing labs settled on: one unmarked prediction (one tap, three
// options), Dodo's 80-second hook with a skip, then the bench, then one real Paper 6 question. The
// explanation film unlocks after the first reading. Every number on the page is simulated, and the
// page says so once.
//
// What this experiment adds to the kit: two readings per trial and a derived value, so the table has
// a column the student does not read off an instrument, and the answer to the experiment is a value
// read off a graph rather than a number in a cell.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import InTestingBadge from "../components/InTestingBadge";
import DodoSlot from "../components/experiment/DodoSlot";
import LabAnswerQuestion from "../components/experiment/LabAnswerQuestion";
import LabBenchBackdrop from "../components/experiment/LabBenchBackdrop";
import LabPrediction from "../components/experiment/LabPrediction";
import OsmosisBench from "../components/experiment/OsmosisBench";
import OsmosisTable from "../components/experiment/OsmosisTable";
import PercentGraph from "../components/experiment/PercentGraph";
import { LabHeader } from "../components/experiment/LabKit";
import { OSMOSIS_LAB } from "../features/defs/osmosisLab";
import { useAuth } from "../lib/auth";
import { useFeature } from "../lib/features";
import { hasRunLab, markLabRun } from "../lib/labProgress";
import { predictionFor, predictionLine } from "../lib/labPrediction";
import { explanationFor, scriptFor } from "../lib/labScript";
import {
  CONCENTRATIONS,
  OSMOSIS_CONSTANTS,
  OSMOSIS_EXPERIMENT,
  WHAT_YOU_DO,
  WHY_IT_IS_FAIR,
  balanceChoices,
  balanceHint,
  enoughForQuestion,
  isotonicLine,
  isotonicPoint,
  massDisplay,
  readingFor,
  tableRows,
} from "../lib/osmosis";
import { cx } from "../lib/utils";

const RUN_MS = 2600;
const LAB_KEY = "osmosis_lab";

const primaryButton =
  "tap inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";
const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-medium text-foreground transition hover:bg-muted";

export default function ExperimentOsmosis() {
  const { user } = useAuth();
  const [stage, setStage] = useState("predict");
  const [predictionChoice, setPredictionChoice] = useState(null);
  const [concentration, setConcentration] = useState(CONCENTRATIONS[0]);
  const [trials, setTrials] = useState([]);
  const [run, setRun] = useState(null);
  const [tapped, setTapped] = useState(null);
  const [bankResult, setBankResult] = useState(null);
  const [draft, setDraft] = useState({});
  const [explanationDismissed, setExplanationDismissed] = useState(false);
  const [hookOpen, setHookOpen] = useState(false);
  const trialId = useRef(0);

  const rows = useMemo(() => tableRows(trials), [trials]);
  const isotonic = useMemo(() => isotonicPoint(rows), [rows]);
  const isotonicText = rows.length >= 3 ? isotonicLine(isotonic) : "";
  const readyForQuestion = enoughForQuestion(trials);
  const unlocked = hasRunLab(LAB_KEY) || rows.length > 0;

  useEffect(() => {
    if (rows.length > 0) markLabRun(LAB_KEY);
  }, [rows.length]);

  const record = useCallback((r) => {
    trialId.current += 1;
    setTrials((list) => [
      ...list,
      {
        id: `o${trialId.current}`,
        concentration: r.concentration,
        attempt: r.attempt,
        initial: r.initial,
        final: r.final,
        outlier: Boolean(r.outlier),
        excluded: false,
      },
    ]);
  }, []);

  // The reading that does not fit is the student's to leave out, and the mean follows what he
  // decides. The page never excludes it for him.
  const toggleExclude = useCallback((id) => {
    setTrials((list) => list.map((t) => (t.id === id ? { ...t, excluded: !t.excluded } : t)));
  }, []);

  // One tap on a concentration runs that trial. The balance question comes once, on the very first
  // reading; every trial after that records itself.
  const startRun = useCallback(
    (atConcentration) => {
      const attempt = trials.filter((t) => t.concentration === atConcentration).length + 1;
      const reading = readingFor(atConcentration, attempt);
      setConcentration(atConcentration);
      setTapped(null);
      setRun({
        concentration: atConcentration,
        attempt,
        initial: reading.initial,
        final: reading.final,
        stage: "soaking",
        askReading: trials.length === 0,
      });
    },
    [trials]
  );

  useEffect(() => {
    if (run?.stage !== "soaking") return undefined;
    const timer = setTimeout(() => {
      setRun((r) => {
        if (!r || r.stage !== "soaking") return r;
        if (r.askReading) return { ...r, stage: "reading" };
        record(r);
        return { ...r, stage: "recorded" };
      });
    }, RUN_MS);
    return () => clearTimeout(timer);
  }, [run?.stage, record]);

  const tapMass = useCallback(
    (value) => {
      if (!run || run.stage !== "reading") return;
      if (value !== run.final) {
        setTapped({ value, hint: balanceHint(run.final, value) });
        return;
      }
      record(run);
      setTapped(null);
      setRun({ ...run, stage: "recorded" });
    },
    [run, record]
  );

  const running = run?.stage === "soaking" || run?.stage === "reading";
  const reading = run?.stage === "reading";
  const options = reading ? balanceChoices(run.final) : [];
  const shownMass = reading
    ? run.final
    : run?.stage === "soaking"
      ? run.initial
      : run?.stage === "recorded"
        ? run.final
        : readingFor(concentration, 1).initial;
  const shownDelta = run?.stage === "recorded" || reading ? (run?.final ?? 0) - (run?.initial ?? 0) : 0;

  return (
    <div className="mx-auto w-full max-w-xl">
      <LabHeader title="Osmosis and sucrose" constants={OSMOSIS_CONSTANTS} />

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
            <OsmosisBench
              concentration={run?.concentration ?? concentration}
              mass={shownMass}
              running={running}
              soaked={run?.stage === "recorded"}
              delta={shownDelta}
            />

            <p className="mt-1 text-[12px] leading-snug text-foreground">{WHAT_YOU_DO}</p>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{WHY_IT_IS_FAIR}</p>

            {(!run || run?.stage === "recorded") && (
              <>
                <p className="mt-2.5 text-[12px] font-medium">
                  Tap a concentration to run that trial. The cylinder is in {concentration.toFixed(2)} mol/dm³.
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {CONCENTRATIONS.map((c) => {
                    const done = trials.some((t) => t.concentration === c);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => startRun(c)}
                        className={cx(
                          "h-10 min-w-[62px] rounded-xl border px-2 text-sm font-semibold tabular-nums transition",
                          c === concentration
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:border-primary/60",
                          c !== concentration && done && "border-emerald-400/70 text-emerald-800"
                        )}
                      >
                        {c.toFixed(2)}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {run?.stage === "soaking" && (
              <p className="mt-2 text-[12px] leading-snug text-muted-foreground">
                The cylinder is soaking. Water is moving across the cell membranes, and the balance will
                say which way once the hour is up.
              </p>
            )}

            {reading && (
              <div className="mt-2 rounded-xl border border-border bg-muted/40 p-2.5">
                <p className="text-center text-[12px] font-medium">What does the balance read?</p>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {options.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => tapMass(value)}
                      className={cx(
                        "h-11 rounded-xl border text-base font-semibold tabular-nums transition",
                        tapped?.value === value
                          ? "border-amber-500 bg-amber-50 text-amber-900"
                          : "border-border bg-card text-foreground hover:border-primary/60"
                      )}
                    >
                      {massDisplay(value)}
                    </button>
                  ))}
                </div>
                {tapped && (
                  <div className="mt-1.5 rounded-xl border border-amber-400/70 bg-amber-50 px-2.5 py-2">
                    <p className="text-[12px] leading-snug text-amber-900">{tapped.hint}</p>
                    <button
                      type="button"
                      onClick={() => tapMass(run.final)}
                      className="mt-1.5 inline-flex h-9 items-center rounded-lg bg-amber-600 px-3 text-[13px] font-semibold text-white"
                    >
                      Tap {massDisplay(run.final)}
                    </button>
                  </div>
                )}
                <p className="mt-1 text-[10px] text-muted-foreground">
                  The cylinder started at {massDisplay(run.initial)}.
                </p>
              </div>
            )}

            {run?.stage === "recorded" && (
              <p className="mt-2 text-[12px] font-medium text-emerald-700">
                Recorded: {massDisplay(run.initial)} to {massDisplay(run.final)} at{" "}
                {run.concentration.toFixed(2)} mol/dm³. The table and the graph have it.
              </p>
            )}
          </div>

          <div>
            <h2 className="mb-1.5 text-sm font-semibold">Your results</h2>
            <OsmosisTable
              rows={rows}
              pending={running ? { concentration: run.concentration, text: "soaking…" } : null}
              onToggleExclude={toggleExclude}
            />
          </div>

          <div>
            <h2 className="mb-1.5 text-sm font-semibold">Your graph</h2>
            <div className="rounded-xl border border-border bg-card p-2">
              <PercentGraph rows={rows} isotonic={rows.length >= 3 ? isotonic : null} />
            </div>
            {isotonicText && (
              <p className="mt-2 rounded-xl border border-emerald-300/70 bg-emerald-50 px-3 py-2 text-[12px] leading-snug text-emerald-900">
                {isotonicText}
              </p>
            )}
          </div>

          {trials.length > 0 && !explanationDismissed && (
            <DodoSlot
              variant="explanation"
              ran={unlocked}
              script={explanationFor(LAB_KEY)}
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
            anchor={OSMOSIS_EXPERIMENT.anchor}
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
                Your own graph said the same thing: the line crossed zero at one concentration, and that
                is the one where the potato and the solution had the same water potential.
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
export function ExperimentOsmosisRoute() {
  const { profileLoading } = useAuth();
  const feature = useFeature(OSMOSIS_LAB.key);
  if (profileLoading || feature.loading) return null;
  if (!feature.visible) return <ExperimentClosed />;
  return <ExperimentOsmosis />;
}
