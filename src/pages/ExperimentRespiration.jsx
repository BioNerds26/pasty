// src/pages/ExperimentRespiration.jsx
//
// The respiration lab: two sealed tubes, hydrogencarbonate indicator, and a colour read at set times.
// Living seeds turn it yellow; boiled seeds leave it purple, and that second tube is the whole reason
// the first one means anything.
//
// The same opening as the other labs: one unmarked prediction (one tap, three options), Dodo's
// 80-second hook with a skip, then the bench, then one real Paper 6 question. The explanation film
// unlocks after the first reading.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import InTestingBadge from "../components/InTestingBadge";
import DodoSlot from "../components/experiment/DodoSlot";
import LabAnswerQuestion from "../components/experiment/LabAnswerQuestion";
import LabBenchBackdrop from "../components/experiment/LabBenchBackdrop";
import LabPrediction from "../components/experiment/LabPrediction";
import RespirationBench from "../components/experiment/RespirationBench";
import RespirationTable from "../components/experiment/RespirationTable";
import { LabHeader } from "../components/experiment/LabKit";
import { RESPIRATION_LAB } from "../features/defs/respirationLab";
import { useAuth } from "../lib/auth";
import { useFeature } from "../lib/features";
import { hasRunLab, markLabRun } from "../lib/labProgress";
import { predictionFor, predictionLine } from "../lib/labPrediction";
import { explanationFor, scriptFor } from "../lib/labScript";
import {
  RESPIRATION_EXPERIMENT,
  TIMES,
  WHAT_YOU_DO,
  WHY_IT_IS_FAIR,
  colourChoices,
  colourFor,
  conclusionFor,
  controlLine,
  enoughForQuestion,
  tableRows,
} from "../lib/respiration";
import { cx } from "../lib/utils";

const RUN_MS = 2400;
const LAB_KEY = "respiration_lab";

const primaryButton =
  "tap inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";
const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-medium text-foreground transition hover:bg-muted";

export default function ExperimentRespiration() {
  const { user } = useAuth();
  const [stage, setStage] = useState("predict");
  const [predictionChoice, setPredictionChoice] = useState(null);
  const [minute, setMinute] = useState(TIMES[0]);
  const [readings, setReadings] = useState([]);
  const [run, setRun] = useState(null);
  const [tapped, setTapped] = useState(null);
  const [bankResult, setBankResult] = useState(null);
  const [draft, setDraft] = useState({});
  const [explanationDismissed, setExplanationDismissed] = useState(false);
  const [hookOpen, setHookOpen] = useState(false);
  const readingId = useRef(0);

  const rows = useMemo(() => tableRows(readings), [readings]);
  const readyForQuestion = enoughForQuestion(readings);
  const unlocked = hasRunLab(LAB_KEY) || readings.length > 0;

  useEffect(() => {
    if (readings.length > 0) markLabRun(LAB_KEY);
  }, [readings.length]);

  const record = useCallback((r) => {
    readingId.current += 1;
    setReadings((list) => [
      ...list,
      { id: `r${readingId.current}`, minute: r.minute, colourA: r.colourA, colourB: r.colourB },
    ]);
  }, []);

  const startRun = useCallback(
    (atMinute) => {
      setMinute(atMinute);
      setTapped(null);
      setRun({
        minute: atMinute,
        colourA: colourFor("A", atMinute),
        colourB: colourFor("B", atMinute),
        stage: "waiting",
        askColour: readings.length === 0,
      });
    },
    [readings.length]
  );

  useEffect(() => {
    if (run?.stage !== "waiting") return undefined;
    const timer = setTimeout(() => {
      setRun((r) => {
        if (!r || r.stage !== "waiting") return r;
        if (r.askColour) return { ...r, stage: "reading" };
        record(r);
        return { ...r, stage: "recorded" };
      });
    }, RUN_MS);
    return () => clearTimeout(timer);
  }, [run?.stage, record]);

  const tapColour = useCallback(
    (colour) => {
      if (!run || run.stage !== "reading") return;
      if (colour !== run.colourA) {
        setTapped({ colour, hint: `Tube A is ${run.colourA}. You tapped ${colour}: look at tube A, not at the seeds or the label.` });
        return;
      }
      record(run);
      setTapped(null);
      setRun({ ...run, stage: "recorded" });
    },
    [run, record]
  );

  const waiting = run?.stage === "waiting" || run?.stage === "reading";
  const reading = run?.stage === "reading";
  const options = reading ? colourChoices("A", run.minute) : [];
  const shownA = run?.stage === "recorded" || reading ? run.colourA : null;
  const shownB = run?.stage === "recorded" || reading ? run.colourB : null;
  const controlText = rows.length > 0 ? controlLine(rows) : "";

  return (
    <div className="mx-auto w-full max-w-xl">
      <LabHeader
        title="Respiration in seeds"
        constants={[
          { id: "seeds", label: "Seeds", value: "same" },
          { id: "indicator", label: "Indicator", value: "same" },
          { id: "sealed", label: "Sealed", value: "together" },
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
            <RespirationBench
              minute={run?.minute ?? minute}
              colourA={shownA}
              colourB={shownB}
              running={waiting}
            />

            <p className="mt-1 text-[12px] leading-snug text-foreground">{WHAT_YOU_DO}</p>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{WHY_IT_IS_FAIR}</p>

            {(!run || run?.stage === "recorded") && (
              <>
                <p className="mt-2.5 text-[12px] font-medium">How long after sealing are you looking?</p>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  {TIMES.map((value) => {
                    const done = readings.some((r) => r.minute === value);
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => startRun(value)}
                        className={cx(
                          "h-10 rounded-xl border text-sm font-semibold tabular-nums transition",
                          value === minute
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:border-primary/60",
                          value !== minute && done && "border-emerald-400/70 text-emerald-800"
                        )}
                      >
                        {value} min
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {run?.stage === "waiting" && (
              <p className="mt-2 text-[12px] leading-snug text-muted-foreground">
                Both tubes are sealed. The seeds are respiring, or they are not.
              </p>
            )}

            {reading && (
              <div className="mt-2 rounded-xl border border-border bg-muted/40 p-2.5">
                <p className="text-center text-[12px] font-medium">What colour is tube A?</p>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {options.map((colour) => (
                    <button
                      key={colour}
                      type="button"
                      onClick={() => tapColour(colour)}
                      className={cx(
                        "h-11 rounded-xl border text-[13px] font-medium capitalize transition",
                        tapped?.colour === colour
                          ? "border-amber-500 bg-amber-50 text-amber-900"
                          : "border-border bg-card text-foreground hover:border-primary/60"
                      )}
                    >
                      {colour}
                    </button>
                  ))}
                </div>
                {tapped && (
                  <div className="mt-1.5 rounded-xl border border-amber-400/70 bg-amber-50 px-2.5 py-2">
                    <p className="text-[12px] leading-snug text-amber-900">{tapped.hint}</p>
                    <button
                      type="button"
                      onClick={() => tapColour(run.colourA)}
                      className="mt-1.5 inline-flex h-9 items-center rounded-lg bg-amber-600 px-3 text-[13px] font-semibold text-white"
                    >
                      Tap {run.colourA}
                    </button>
                  </div>
                )}
              </div>
            )}

            {run?.stage === "recorded" && (
              <p className="mt-2 text-[12px] font-medium text-emerald-700">
                Recorded at {run.minute} min: tube A {run.colourA}, tube B {run.colourB}.{" "}
                {conclusionFor("A", run.minute)}.
              </p>
            )}
          </div>

          <div>
            <h2 className="mb-1.5 text-sm font-semibold">Your results</h2>
            <RespirationTable rows={rows} />
            {controlText && (
              <p className="mt-2 rounded-xl border border-border bg-card px-3 py-2 text-[12px] leading-snug text-muted-foreground">
                {controlText}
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
            anchor={RESPIRATION_EXPERIMENT.anchor}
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
                Your table said what the paper wants: the living seeds released carbon dioxide and the
                boiled ones did not, and the second tube is what makes the first one mean something.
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
export function ExperimentRespirationRoute() {
  const { profileLoading } = useAuth();
  const feature = useFeature(RESPIRATION_LAB.key);
  if (profileLoading || feature.loading) return null;
  if (!feature.visible) return <ExperimentClosed />;
  return <ExperimentRespiration />;
}
