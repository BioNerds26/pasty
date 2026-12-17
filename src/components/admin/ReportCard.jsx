import { chapterName, prettyDate } from "../../lib/weeklyReport";
import { boardLabel } from "../../lib/practice";
import { SUPPORT_TITLE, buildSupportTip, cleanMeta, scoreStatus } from "../../lib/report";

// The A4 weekly report. It matches the parent report (ParentReport.jsx): navy header, effort-first cards,
// calm emerald for strengths and warm amber for chapters needing work (never red), and the Arabic parent tip.
// It is always light (white paper), whatever theme the site is in.
// Everything is styled inline with plain hex colours on purpose: the PDF maker (html2canvas) cannot read
// the modern colour formats Tailwind uses, and inline styles also guarantee the PDF matches the preview.

export const A4_WIDTH = 794; // px at 96 dpi
export const A4_HEIGHT = 1123;

const C = {
  navy: "#0b1f4b",
  blue: "#2563eb",
  ink: "#0f172a",
  slate: "#475569",
  muted: "#64748b",
  line: "#e2e8f0",
  soft: "#f8fafc",
  green: "#059669",
  greenText: "#047857",
  greenBg: "#ecfdf5",
  greenLine: "#a7f3d0",
  amber: "#d97706",
  amberText: "#b45309",
  amberBg: "#fffbeb",
  amberLine: "#fcd34d",
  blueBg: "#eff6ff",
  blueLine: "#bfdbfe",
};
// The parent report card is its own A4 surface with its own stack, so it names Cairo as well: a parent's
// PDF and the student's screen should not be in two different Arabic typefaces.
const FONT = 'Inter, "Cairo", "Segoe UI", "Noto Sans Arabic", Tahoma, Roboto, Arial, sans-serif';

const label = { fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: C.muted };
const card = { border: `1px solid ${C.line}`, borderRadius: 12, background: "#ffffff" };

// Effort-first KPI card: icon + big number, then the label and a short subtitle
function Kpi({ tone, icon, value, title, sub }) {
  const t = {
    gold: { bg: C.amberBg, line: C.amberLine },
    blue: { bg: C.blueBg, line: C.blueLine },
    calm: { bg: "#ffffff", line: C.line },
  }[tone];
  return (
    <div style={{ border: `1px solid ${t.line}`, background: t.bg, borderRadius: 12, padding: "14px 16px", minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 20, lineHeight: 1 }}>{icon}</span>
        <span style={{ fontSize: 28, fontWeight: 700, color: C.ink, lineHeight: 1.1, letterSpacing: "-0.02em" }}>{value}</span>
      </div>
      <div style={{ marginTop: 6, fontSize: 12, fontWeight: 600, color: C.slate }}>{title}</div>
      <div style={{ marginTop: 2, fontSize: 11.5, color: C.muted, lineHeight: 1.35 }}>{sub}</div>
    </div>
  );
}

function ChapterBox({ title, tone, chapter, empty, note, detail }) {
  const color = tone === "strong" ? C.greenText : C.amberText;
  const bg = tone === "strong" ? C.greenBg : C.amberBg;
  const line = tone === "strong" ? C.greenLine : C.amberLine;
  return (
    <div style={{ border: `1px solid ${line}`, background: bg, borderRadius: 12, padding: "14px 16px", flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: C.ink }}>{title}</div>
      {chapter ? (
        <>
          <div style={{ marginTop: 8, display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
            <span style={{ fontSize: 13.5, color: C.ink, lineHeight: 1.35 }}>{chapterName(chapter.topic)}</span>
            <span style={{ fontSize: 15, fontWeight: 700, color, flexShrink: 0 }}>{chapter.accuracy}%</span>
          </div>
          {/* the percentage is this week's, so it says so; the history is a count, not a score */}
          <div style={{ marginTop: 4, fontSize: 11.5, color: C.muted, lineHeight: 1.35 }}>{detail}</div>
        </>
      ) : (
        <div style={{ marginTop: 8, fontSize: 12.5, color: C.slate, lineHeight: 1.45 }}>{empty}</div>
      )}
      {note && chapter && <div style={{ marginTop: 10, fontSize: 11.5, color: C.slate, lineHeight: 1.45 }}>{note}</div>}
    </div>
  );
}

function focusText(report, first) {
  if (!report.weakest) {
    if (report.enoughEvidence === false) {
      return "There were not enough answers on any one chapter this week to say what needs work. A few more questions on the same chapter will make it clear.";
    }
    return report.strongest
      ? "Results are strong. Keep practising mixed questions and timed papers to stay at this level."
      : "Start with a first practice session so Pasty can find the chapters that need work.";
  }
  return `Revise ${chapterName(report.weakest.topic)}. Practise questions on this chapter this week and review each mistake with the video explanations.`;
}

// student: profile row, report: from buildWeeklyReport, period: { from, to, label }, logo: data URL or null
export default function ReportCard({ student, report, period, logo }) {
  const zero = report.solved === 0;
  const first = String(student.full_name || "Your child").trim().split(/\s+/)[0];
  const status = scoreStatus(report.accuracy);
  // admin_weekly_stats() returns no streak, so this card shows the week's active days. The variable keeps
  // its old name only so this patch can land before or after the tip patch without breaking the build.
  const streak = Number(report.activeDays) || 0;
  const total = report.total ?? report.solved;

  // Only meaningful details are shown: empty, "Other" and placeholder school / year are left out
  const school = cleanMeta(student.school, { needsLetter: true });
  const year = cleanMeta(student.school_year);
  const meta = [
    ["Student", student.full_name],
    school && ["School", school],
    year && ["Year", year],
    ["Exam board", boardLabel(student.board)],
  ].filter((row) => row && row[1]);

  // Activity only. `streak` above is active days whenever the real streak is missing, and handing that
  // to the tip is what used to let it talk about consistency and daily commitment.
  const tip = buildSupportTip({ weekCount: report.solved });

  return (
    <div
      style={{
        width: A4_WIDTH,
        height: A4_HEIGHT,
        boxSizing: "border-box",
        background: "#ffffff",
        color: C.ink,
        fontFamily: FONT,
        position: "relative",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Header */}
      <header style={{ background: C.navy, color: "#ffffff", padding: "28px 48px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
        <div>
          <div style={{ fontSize: 11.5, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: "rgba(255,255,255,0.7)" }}>
            Pasty · {boardLabel(student.board)} Biology
          </div>
          <div style={{ marginTop: 6, fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em" }}>Weekly progress report</div>
          <div style={{ marginTop: 5, fontSize: 13, color: "rgba(255,255,255,0.7)" }}>{period.label}</div>
        </div>
        {logo ? (
          <img src={logo} alt="" style={{ height: 44, width: "auto", display: "block" }} />
        ) : (
          <div style={{ width: 44, height: 44, borderRadius: 11, background: "#ffffff", color: C.navy, fontSize: 24, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>
            P
          </div>
        )}
      </header>

      <div style={{ padding: "26px 48px 0", display: "flex", flexDirection: "column", gap: 22, flex: 1 }}>
        {/* Student details */}
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${meta.length}, minmax(0, 1fr))`, gap: 16 }}>
          {meta.map(([k, v]) => (
            <div key={k} style={{ minWidth: 0 }}>
              <div style={label}>{k}</div>
              <div style={{ marginTop: 5, fontSize: 14, fontWeight: 600, color: C.ink, lineHeight: 1.3, overflowWrap: "anywhere" }}>{v}</div>
            </div>
          ))}
        </div>

        {/* Activity first (days, questions), then the score with a reassuring label */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
          <Kpi
            tone="gold"
            icon="📅"
            value={streak}
            title="Days practised this week"
            sub={streak > 0 ? `${first} practised on ${streak} of the last 7 days` : `${first} has not practised yet this week`}
          />
          <Kpi
            tone="blue"
            icon="✅"
            value={total}
            title="Questions solved"
            sub={report.total != null && report.total > report.solved ? `${report.solved} in the last 7 days` : "In the last 7 days"}
          />
          <Kpi
            tone="calm"
            icon="🎯"
            value={report.accuracy == null ? "—" : `${report.accuracy}%`}
            title="Overall score"
            sub={status ? status.en : "Starts with the first answers"}
          />
        </div>

        {zero ? (
          <div style={{ borderRadius: 12, background: C.soft, border: `1px solid ${C.line}`, padding: "18px 20px", fontSize: 13.5, lineHeight: 1.6, color: C.slate }}>
            {first} has not practised on Pasty in the last 7 days. A short 15-minute review session is a great way to
            restart: even a handful of questions from one chapter keeps the learning fresh and the momentum going.
          </div>
        ) : (
          <div style={{ display: "flex", gap: 12, alignItems: "stretch" }}>
            <ChapterBox
              title="Strongest chapter this week"
              tone="strong"
              chapter={report.strongest}
              empty="Not enough answers yet."
              detail={report.strongest ? `this week · ${report.strongest.solved} ${report.strongest.solved === 1 ? "question" : "questions"}` : null}
            />
            <ChapterBox
              title="Chapter needing work this week"
              tone="work"
              chapter={report.weakest}
              empty={report.enoughEvidence === false ? "Not enough answers this week to say." : "Nothing urgent. Results are strong."}
              detail={
                report.weakest
                  ? `this week · ${report.weakest.accuracy}% from ${report.weakest.solved} ${report.weakest.solved === 1 ? "question" : "questions"}${
                      report.weakest.allTime != null ? ` · ${report.weakest.allTime} answers on this chapter in total` : ""
                    }`
                  : null
              }
              note="Step-by-step video explanations are available on Pasty for every missed question."
            />
          </div>
        )}

        {!zero && !report.weakest && (
          <div style={{ fontSize: 11.5, color: C.muted, marginTop: -10 }}>
            Step-by-step video explanations are available on Pasty for every missed question.
          </div>
        )}

        {/* Recommended focus */}
        <div style={{ borderRadius: 12, border: `1px solid ${C.blueLine}`, background: C.blueBg, padding: "14px 16px" }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#1e40af" }}>Recommended focus</div>
          <div style={{ marginTop: 6, fontSize: 13.5, lineHeight: 1.55, color: C.ink }}>{zero ? "Start with a 15-minute review session on one chapter this week." : focusText(report, first)}</div>
        </div>

        {/* Weekly parent tip, in Arabic (right to left) */}
        <div dir="rtl" lang="ar" style={{ borderRadius: 12, border: `1px solid ${C.amberLine}`, background: C.amberBg, padding: "14px 18px" }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: C.ink }}>💡 {SUPPORT_TITLE}</div>
          <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6, fontSize: 13.5, lineHeight: 1.75, color: C.ink }}>
            {tip.paragraphs.map((p) => (
              <p key={p} style={{ margin: 0 }}>{p}</p>
            ))}
          </div>
          <div style={{ marginTop: 10, borderRadius: 10, border: `1px solid ${C.amberLine}`, background: "#ffffff", padding: "10px 14px" }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.amberText }}>جملة تقدر تقولها له:</div>
            <div style={{ marginTop: 4, fontSize: 13.5, fontWeight: 600, lineHeight: 1.7 }}>«{tip.phrase}»</div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer style={{ margin: "16px 48px 26px", paddingTop: 12, borderTop: `1px solid ${C.line}`, textAlign: "center", fontSize: 11.5, color: C.muted }}>
        Scores are marks earned out of marks available, so longer questions count for more. Generated by Pasty · Pasty.site
        <span style={{ margin: "0 8px" }}>|</span>
        {prettyDate(period.to)}
      </footer>
    </div>
  );
}
