import { chapterName, prettyDate } from "../../lib/weeklyReport";
import { boardLabel } from "../../lib/practice";

// The A4 weekly report. It is always light (white paper, navy and blue), whatever theme the site is in.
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
  amber: "#b45309",
};
const FONT = 'Inter, "Segoe UI", Roboto, Arial, sans-serif';

const TRACK = {
  astar: { bg: "#dcfce7", fg: "#166534" },
  a: { bg: "#dbeafe", fg: "#1e40af" },
  focus: { bg: "#fef3c7", fg: "#92400e" },
};

const label = { fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: C.muted };
const card = { border: `1px solid ${C.line}`, borderRadius: 12, background: "#ffffff" };

function Kpi({ title, children, sub }) {
  return (
    <div style={{ ...card, padding: "16px 16px 14px", display: "flex", flexDirection: "column", gap: 8, minHeight: 112 }}>
      <div style={label}>{title}</div>
      <div style={{ flex: 1, display: "flex", alignItems: "center" }}>{children}</div>
      <div style={{ fontSize: 11, color: C.muted, lineHeight: 1.35 }}>{sub}</div>
    </div>
  );
}

const bigNumber = { fontSize: 34, fontWeight: 700, color: C.navy, lineHeight: 1, letterSpacing: "-0.02em" };

function Section({ title, children }) {
  return (
    <section style={{ marginTop: 26 }}>
      <h2 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 700, color: C.navy }}>{title}</h2>
      {children}
    </section>
  );
}

function Focus({ title, accent, topic, detail, empty }) {
  return (
    <div style={{ ...card, borderLeft: `4px solid ${accent}`, padding: "14px 16px", flex: 1, minWidth: 0 }}>
      <div style={{ ...label, color: accent }}>{title}</div>
      {topic ? (
        <>
          <div style={{ marginTop: 8, fontSize: 15, fontWeight: 700, color: C.ink, lineHeight: 1.3 }}>
            {chapterName(topic.topic)}
          </div>
          <div style={{ marginTop: 4, fontSize: 12, color: C.slate }}>{detail(topic)}</div>
        </>
      ) : (
        <div style={{ marginTop: 8, fontSize: 13, color: C.slate, lineHeight: 1.45 }}>{empty}</div>
      )}
    </div>
  );
}

// student: profile row, report: from buildWeeklyReport, period: { from, to, label }, logo: data URL or null
export default function ReportCard({ student, report, period, logo }) {
  const zero = report.solved === 0;
  const first = String(student.full_name || "Your child").trim().split(/\s+/)[0];

  return (
    <div
      style={{
        width: A4_WIDTH,
        height: A4_HEIGHT,
        boxSizing: "border-box",
        padding: "0 48px 30px",
        background: "#ffffff",
        color: C.ink,
        fontFamily: FONT,
        position: "relative",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div style={{ height: 8, background: C.navy, margin: "0 -48px 32px" }} />

      {/* Header */}
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          paddingBottom: 20,
          borderBottom: `2px solid ${C.blue}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {logo ? (
            <img src={logo} alt="" style={{ height: 40, width: "auto", display: "block" }} />
          ) : (
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: C.navy,
                color: "#ffffff",
                fontSize: 22,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              P
            </div>
          )}
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, color: C.navy, letterSpacing: "-0.02em", lineHeight: 1 }}>
              Pasty
            </div>
            <div style={{ marginTop: 5, fontSize: 12, color: C.muted }}>IGCSE Biology practice platform</div>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: C.navy }}>Weekly Progress Report</div>
          <div style={{ marginTop: 5, fontSize: 12, color: C.slate }}>{period.label}</div>
        </div>
      </header>

      {/* Student details */}
      <div
        style={{
          ...card,
          background: C.soft,
          marginTop: 22,
          padding: "16px 20px",
          display: "grid",
          gridTemplateColumns: "1.5fr 1.4fr 0.8fr 1.3fr",
          gap: 16,
        }}
      >
        {[
          ["Student", student.full_name],
          ["School", student.school || "—"],
          ["Year", student.school_year || "—"],
          ["Exam board", boardLabel(student.board)],
        ].map(([k, v]) => (
          <div key={k} style={{ minWidth: 0 }}>
            <div style={label}>{k}</div>
            <div style={{ marginTop: 5, fontSize: 13.5, fontWeight: 600, color: C.ink, lineHeight: 1.3 }}>{v}</div>
          </div>
        ))}
      </div>

      {zero ? (
        /* ---------- Weekly Activity Reminder ---------- */
        <div
          style={{
            ...card,
            marginTop: 30,
            padding: "44px 40px",
            textAlign: "center",
            borderTop: `4px solid ${C.blue}`,
          }}
        >
          <div style={{ ...label, color: C.blue }}>Weekly Activity Reminder</div>
          <div style={{ marginTop: 22, fontSize: 76, fontWeight: 800, color: C.navy, lineHeight: 1 }}>0</div>
          <div style={{ marginTop: 10, fontSize: 18, fontWeight: 700, color: C.navy }}>
            practice sessions completed this week
          </div>
          <p style={{ margin: "22px auto 0", maxWidth: 520, fontSize: 14, lineHeight: 1.65, color: C.slate }}>
            {first} has not completed any practice sessions on Pasty in the last 7 days. We kindly encourage a short
            15-minute review session: even a handful of questions from one chapter helps keep the learning fresh and
            the momentum going.
          </p>
          <div
            style={{
              display: "inline-block",
              marginTop: 26,
              padding: "10px 18px",
              borderRadius: 999,
              background: "#dbeafe",
              color: "#1e40af",
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            Suggested next step: a 15-minute review session
          </div>
        </div>
      ) : (
        <>
          {/* ---------- KPI cards ---------- */}
          <div style={{ marginTop: 22, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
            <Kpi title="Questions Solved" sub="In the last 7 days">
              <span style={bigNumber}>{report.solved}</span>
            </Kpi>
            <Kpi title="Weighted Accuracy" sub="Marks earned ÷ marks available">
              <span style={bigNumber}>{report.accuracy}%</span>
            </Kpi>
            <Kpi title="Active Study Days" sub="Days with at least one question">
              <span style={bigNumber}>
                {report.activeDays}
                <span style={{ fontSize: 15, fontWeight: 600, color: C.muted, letterSpacing: 0 }}> / 7 Days</span>
              </span>
            </Kpi>
            <Kpi title="Current Grade Track" sub="Based on this week's accuracy">
              <span
                style={{
                  display: "inline-block",
                  padding: "8px 14px",
                  borderRadius: 999,
                  background: TRACK[report.track.key].bg,
                  color: TRACK[report.track.key].fg,
                  fontSize: 16,
                  fontWeight: 800,
                }}
              >
                {report.track.label}
              </span>
            </Kpi>
          </div>

          {/* ---------- Paper performance ---------- */}
          <Section title="Performance by Paper Type">
            <div style={{ ...card, padding: "8px 18px" }}>
              {report.papers.map((p, i) => (
                <div
                  key={p.value}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    padding: "12px 0",
                    borderTop: i ? `1px solid ${C.line}` : "none",
                  }}
                >
                  <div style={{ width: 70, fontSize: 13, fontWeight: 700, color: C.navy }}>{p.label}</div>
                  <div style={{ flex: 1, height: 12, borderRadius: 6, background: "#e2e8f0", overflow: "hidden" }}>
                    {p.accuracy != null && (
                      <div
                        style={{
                          width: `${Math.max(p.accuracy, 2)}%`,
                          height: "100%",
                          borderRadius: 6,
                          background: C.blue,
                        }}
                      />
                    )}
                  </div>
                  <div style={{ width: 118, textAlign: "right", fontSize: 12.5, color: C.slate }}>
                    {p.accuracy != null ? (
                      <>
                        <strong style={{ color: C.ink }}>{p.accuracy}%</strong> · {p.solved} {p.solved === 1 ? "Q" : "Qs"}
                      </>
                    ) : (
                      <span style={{ color: C.muted }}>No questions</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* ---------- Topic focus ---------- */}
          <Section title="Topic Focus">
            <div style={{ display: "flex", gap: 12 }}>
              <Focus
                title="Strongest chapter"
                accent={C.green}
                topic={report.strongest}
                detail={(t) => `${t.accuracy}% accuracy · ${t.solved} ${t.solved === 1 ? "question" : "questions"}`}
                empty="No chapter data this week."
              />
              <Focus
                title="Chapter needing revision"
                accent={C.amber}
                topic={report.weakest}
                detail={(t) => `${t.accuracy}% accuracy · ${t.solved} ${t.solved === 1 ? "question" : "questions"}`}
                empty="No weak chapter this week. Every chapter practised scored 80% or more, or only one chapter was practised."
              />
            </div>
          </Section>
        </>
      )}

      {/* Footer */}
      <footer
        style={{
          marginTop: "auto",
          paddingTop: 14,
          borderTop: `1px solid ${C.line}`,
          textAlign: "center",
          fontSize: 11.5,
          color: C.muted,
        }}
      >
        Generated by Pasty · Pasty.site
        <span style={{ margin: "0 8px" }}>|</span>
        {prettyDate(period.to)}
      </footer>
    </div>
  );
}
