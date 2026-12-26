// Pasty SEO prerender: writes a real HTML page for every sound published question, plus
// robots.txt and sitemap.xml, into dist/ after `vite build`.
//
// Why: the app is a single-page React app. `dist/index.html` is an empty <div id="root">, and
// public/_redirects answers every URL with that same file and a 200, so a crawler that does not run
// JavaScript sees one empty page for every address on the site. This step gives it real text.
//
// Run: node scripts/seo-prerender.mjs        (after vite build)
// Needs: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the environment. Both are already set in
// the Cloudflare Pages build variables, because `vite build` bakes them into the bundle.
//
// If they are missing, the read fails, or the page count collapses, this script exits 1 and the
// deploy fails. It used to exit 0 and publish a sitemap with no question pages: the deploy looked
// healthy, the site served an empty shell, and nothing said so. A failed build keeps the last good
// deploy live, which is the safer of the two.
//
// Nothing here touches the app: no React file, no route, no style. The pages are standalone HTML and
// the SPA's own addresses are untouched.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY;
const SITE = process.env.SITE_ORIGIN || "https://pasty.site";
const OUT = "dist";
// 500 keeps each page of rows cheap enough to answer well inside Supabase's statement timeout.
const PAGE_SIZE = 500;

// A single 57014 statement timeout during a build used to drop every question page while the deploy
// still reported success. Retry a slow or failed read before giving up.
const RETRIES = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// qa_status values that mean "reviewed and fit to show". Everything else on a published row reads as
// not signed off yet: pending, ch1_image_review, hidden_old_pending_new_set_signoff,
// unpublished_missing_diagram, *_options_are_drawing_descriptions. To widen or narrow the published
// set, change this list.
const SOUND_STATUSES = ["approved", "verified", "verified_text_only", "v2_imported"];

// Same two statuses src/lib/questionGuard.js keeps away from students, repeated here so a bulk
// publish mistake can never reach an indexed page.
const NEVER_PUBLISH = ["archived_duplicate", "excluded_outside_bank_do_not_publish"];

const BOARD_LABEL = { cambridge_0610: "Cambridge IGCSE 0610", edexcel_4bi1: "Edexcel 4BI1" };
const SESSION_LABEL = { may_jun: "May/June", oct_nov: "Oct/Nov", feb_mar: "Feb/March", jan: "January" };

const log = (...a) => console.log("[seo]", ...a);

function writeCrawlerFiles(urls, note) {
  const today = new Date().toISOString().slice(0, 10);
  const core = [
    { path: "/", priority: "1.0" },
    { path: "/try", priority: "0.9" },
    { path: "/privacy", priority: "0.2" },
    { path: "/terms", priority: "0.2" },
  ];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${core.map((c) => `  <url><loc>${SITE}${c.path}</loc><lastmod>${today}</lastmod><priority>${c.priority}</priority></url>`).join("\n")}
${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join("\n")}
</urlset>
`;
  writeFileSync(join(OUT, "sitemap.xml"), sitemap);
  writeFileSync(
    join(OUT, "robots.txt"),
    `User-agent: *
Allow: /
Disallow: /p/
Disallow: /admin
Disallow: /dashboard
Disallow: /practice
Disallow: /revision
Disallow: /plan
Disallow: /profile
Disallow: /report
Disallow: /welcome-challenge

Sitemap: ${SITE}/sitemap.xml
`
  );
  log(`robots.txt and sitemap.xml written (${urls.length + core.length} urls)${note ? ` - ${note}` : ""}`);
}

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("[seo] FAILED: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are not set, so no question page can be written.");
  console.error("[seo] Set both in the Cloudflare Pages build variables. Not deploying a site with no question pages.");
  process.exit(1);
}

const headers = { apikey: SUPABASE_KEY };
// A new-style publishable key is not a JWT, and sending it as a bearer token is not needed: apikey
// alone is enough for the anon role.
if (SUPABASE_KEY.startsWith("eyJ")) headers.Authorization = `Bearer ${SUPABASE_KEY}`;

async function api(path, attempt = 1) {
  let failure;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers });
    if (res.ok) return await res.json();
    failure = new Error(`${res.status} ${await res.text()}`);
  } catch (error) {
    failure = error;
  }
  if (attempt < RETRIES) {
    const wait = 2000 * attempt;
    log(`read failed (${failure.message.slice(0, 120)}), retrying in ${wait / 1000}s [${attempt}/${RETRIES - 1}]`);
    await sleep(wait);
    return api(path, attempt + 1);
  }
  throw failure;
}

// ---------- text helpers ----------
const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// Stems carry <br> and the odd <sub>/<sup>; keep those few tags, escape everything else.
const rich = (s) =>
  esc(s)
    .replace(/&lt;br\s*\/?&gt;/gi, "<br>")
    .replace(/&lt;(\/?)(sub|sup|b|i|em)&gt;/gi, "<$1$2>");

const plain = (s) => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

const normalise = (s) =>
  plain(s)
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const slug = (code, id) =>
  String(code || id)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");

const shortHead = (text) => {
  if (text.length <= 80) return text;
  const cut = text.slice(0, 80);
  const at = cut.lastIndexOf(" ");
  return (at > 40 ? cut.slice(0, at) : cut).replace(/[.,;:]$/, "") + "\u2026";
};

const paperLabel = (p) => {
  const m = /^paper_(\d+)$/.exec(String(p || ""));
  return m ? `Paper ${m[1]}` : String(p || "");
};

// ---------- quality gate ----------
function optionsOf(q) {
  let o = q.options;
  if (typeof o === "string") {
    try {
      o = JSON.parse(o);
    } catch {
      o = null;
    }
  }
  if (Array.isArray(o)) {
    return o.filter((x) => x && plain(x.text)).map((x) => ({ key: String(x.key || ""), text: String(x.text) }));
  }
  if (o && typeof o === "object") {
    return ["A", "B", "C", "D"]
      .filter((k) => Array.isArray(o[k]) && o[k].length > 0)
      .map((k) => ({ key: k, text: o[k].join(" | ") }));
  }
  return [];
}

const pointsOf = (q) => (Array.isArray(q.mark_scheme_points) ? q.mark_scheme_points.filter((p) => plain(p)) : []);

// Part labels read like "a", "b(ii)", "(a)(i)". Turn one into a sortable key.
const romanValue = (s) => {
  const map = { i: 1, v: 5, x: 10 };
  let total = 0;
  for (let n = 0; n < s.length; n++) {
    const here = map[s[n]];
    const next = map[s[n + 1]] ?? 0;
    total += here < next ? -here : here;
  }
  return total;
};

function labelKey(label) {
  const s = String(label || "").toLowerCase().replace(/[()\s]+/g, "");
  if (!s || s === "all") return [0, 0];
  const m = /^([a-z])([ivx]*)$/.exec(s);
  if (m) return [m[1].charCodeAt(0), romanValue(m[2])];
  return [s.charCodeAt(0) || 0, 0];
}

const byKey = (a, b) => a[0] - b[0] || a[1] - b[1];

// A group whose parts are stored in a different order from their printed labels renders out of order,
// because src/lib/questionSet.js sorts parts by sub_order. Those groups are held back.
function brokenGroups(rows) {
  const groups = new Map();
  for (const r of rows) {
    if (!r.group_id) continue;
    if (!groups.has(r.group_id)) groups.set(r.group_id, []);
    groups.get(r.group_id).push(r);
  }
  const broken = new Set();
  let groupOrderNotes = 0;
  for (const [id, parts] of groups) {
    if (parts.length < 2) continue;
    const bySubOrder = [...parts].sort((a, b) => (a.sub_order ?? 999) - (b.sub_order ?? 999));
    const byLabel = [...parts].sort((a, b) => byKey(labelKey(a.sub_label), labelKey(b.sub_label)));
    if (bySubOrder.map((r) => r.source_code).join("|") !== byLabel.map((r) => r.source_code).join("|")) broken.add(id);
    // group_order is not what the app sorts by; count it only so the log can say it was looked at.
    const byGroupOrder = [...parts].sort((a, b) => (a.group_order ?? 999) - (b.group_order ?? 999));
    if (byGroupOrder.map((r) => r.source_code).join("|") !== bySubOrder.map((r) => r.source_code).join("|")) groupOrderNotes++;
  }
  return { broken, groupOrderNotes };
}

function reasonsToExclude(q, broken) {
  const reasons = [];
  const status = q.qa_status;
  if (status && NEVER_PUBLISH.includes(status)) reasons.push("flagged never-publish");
  else if (status && !SOUND_STATUSES.includes(status)) reasons.push(`qa_status=${status}`);

  const stemText = plain(q.stem);
  const stemImages = Array.isArray(q.stem_image_urls) ? q.stem_image_urls.filter(Boolean) : [];
  if (!stemText && stemImages.length === 0) reasons.push("no stem");

  const options = optionsOf(q);
  const points = pointsOf(q);
  const isChoice = q.format === "mcq" || q.format === "mcq_table";
  if (isChoice) {
    if (options.length < 2) reasons.push("empty option buttons");
    else if (!options.some((o) => o.key === q.correct_option)) reasons.push("no correct option among the options");
  } else {
    if (!plain(q.mark_scheme) && points.length === 0) reasons.push("no mark scheme");
    // Fewer answer points than marks means two marks were merged into one point: the question cannot
    // be marked out of what it prints.
    else if (points.length > 0 && Number(q.max_marks) > points.length) reasons.push("merged mark-scheme marks");
  }

  const hint = normalise(q.hint);
  if (hint.length > 10) {
    const answers = [options.find((o) => o.key === q.correct_option)?.text, ...points]
      .map(normalise)
      .filter((t) => t.length > 8);
    if (answers.some((t) => hint.includes(t))) reasons.push("hint gives the answer away");
  }

  if (q.group_id && broken.has(q.group_id)) reasons.push("parts out of order");
  return reasons;
}

// ---------- page ----------
function pageHtml({ title, description, canonical, body }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="article">
<meta property="og:url" content="${canonical}">
<meta property="og:site_name" content="Pasty">
<meta name="theme-color" content="#2563eb">
<link rel="icon" type="image/png" href="/logo.png">
<style>
:root{--primary:#2563eb;--fg:#0f172a;--muted:#475569;--border:#e2e8f0;--bg:#f8fafc}
*{box-sizing:border-box}
body{margin:0;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--fg);background:var(--bg);line-height:1.6}
a{color:var(--primary)}
img{max-width:100%;height:auto;border-radius:10px;border:1px solid var(--border);background:#fff}
header{border-bottom:1px solid var(--border);background:#fff}
.wrap{max-width:760px;margin:0 auto;padding:0 20px}
header .wrap{display:flex;align-items:center;justify-content:space-between;height:64px}
.brand{font-weight:700;font-size:18px;text-decoration:none;color:var(--fg)}
.cta{display:inline-flex;align-items:center;height:40px;padding:0 18px;border-radius:999px;background:var(--primary);color:#fff;text-decoration:none;font-weight:600;font-size:14px}
main{padding:36px 0 56px}
h1{font-size:28px;line-height:1.25;margin:0 0 6px}
.crumbs{font-size:13px;color:var(--muted);margin:0 0 22px}
.card{background:#fff;border:1px solid var(--border);border-radius:16px;padding:24px;margin:0 0 18px}
.card h2{font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 12px}
.stem{font-size:17px;margin:0}
.fig{margin:14px 0 0}
ol.options{list-style:none;padding:0;margin:16px 0 0}
ol.options li{border:1px solid var(--border);border-radius:10px;padding:10px 14px;margin:0 0 8px}
ol.options li.correct{border-color:#10b981;background:#ecfdf5}
.tag{font-size:12px;font-weight:700;color:#047857;margin-left:8px}
p{margin:0 0 10px}
footer{border-top:1px solid var(--border);padding:22px 0;font-size:13px;color:var(--muted);background:#fff}
</style>
</head>
<body>
<header><div class="wrap"><a class="brand" href="/">Pasty</a><a class="cta" href="/try">Practise free</a></div></header>
<main><div class="wrap">
${body}
</div></main>
<footer><div class="wrap">Pasty · IGCSE &amp; O-Level Biology practice · <a href="/try">try a set free</a></div></footer>
</body>
</html>`;
}

// ---------- run ----------
let rows;
try {
  rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const batch = await api(
      `questions?select=id,source_code,format,stem,options,correct_option,mark_scheme,mark_scheme_points,` +
        `mark_scheme_image_urls,stem_image_urls,max_marks,hint,qa_status,group_id,group_order,sub_order,sub_label,` +
        `topic_id,board,paper,year,session,examiner_notes&is_published=eq.true&order=id&limit=${PAGE_SIZE}&offset=${from}`
    );
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
} catch (error) {
  console.error(`[seo] FAILED: could not read questions from Supabase after ${RETRIES} attempts (${error.message}).`);
  console.error("[seo] Not publishing a sitemap without the question pages. The last good deploy stays live.");
  process.exit(1);
}

log(`published questions read: ${rows.length}`);

let topics = [];
try {
  topics = await api("topics?select=id,title");
} catch {
  topics = [];
}
const topicTitle = new Map(topics.map((t) => [t.id, t.title]));

const { broken, groupOrderNotes } = brokenGroups(rows);
if (broken.size) log(`groups whose parts are stored out of order (held back): ${broken.size}`);
if (groupOrderNotes) log(`groups where group_order disagrees with sub_order (not held back: the app sorts by sub_order): ${groupOrderNotes}`);

const counts = new Map();
const urls = [];
let written = 0;

for (const q of rows) {
  const reasons = reasonsToExclude(q, broken);
  if (reasons.length) {
    for (const r of reasons) counts.set(r, (counts.get(r) || 0) + 1);
    continue;
  }

  const code = slug(q.source_code, q.id);
  const stemText = plain(q.stem);
  const head = stemText || `${topicTitle.get(q.topic_id) || "IGCSE Biology"} question ${q.source_code || ""}`.trim();
  const topic = topicTitle.get(q.topic_id) || "IGCSE Biology";
  const title = `${shortHead(head)} | ${topic} | Pasty`;
  const description = stemText
    ? `${stemText.slice(0, 175)} Worked answer${q.max_marks ? ` (${q.max_marks} mark${q.max_marks > 1 ? "s" : ""})` : ""} and explanation, Cambridge IGCSE Biology 0610.`
    : `${topic} question from Cambridge IGCSE Biology 0610 with the mark scheme and an explanation.`;
  const metaLine = [
    BOARD_LABEL[q.board] || q.board,
    paperLabel(q.paper),
    [SESSION_LABEL[q.session] || q.session, q.year].filter(Boolean).join(" "),
    q.source_code,
  ]
    .filter(Boolean)
    .join(" · ");

  const stemImages = (q.stem_image_urls || [])
    .filter(Boolean)
    .map((src) => `<p class="fig"><img src="${esc(src)}" alt="${esc(shortHead(head))}" loading="lazy"></p>`)
    .join("");

  const options = optionsOf(q);
  const optionsHtml =
    options.length > 0 && (q.format === "mcq" || q.format === "mcq_table")
      ? '<ol class="options">' +
        options
          .map(
            (o) =>
              `<li class="${o.key === q.correct_option ? "correct" : ""}"><strong>${esc(o.key)}</strong>. ${rich(o.text)}${
                o.key === q.correct_option ? '<span class="tag">correct</span>' : ""
              }</li>`
          )
          .join("") +
        "</ol>"
      : "";

  const schemeText = q.mark_scheme || pointsOf(q).join("; ");
  const schemeImages = (q.mark_scheme_image_urls || [])
    .filter(Boolean)
    .map((src) => `<p class="fig"><img src="${esc(src)}" alt="Mark scheme for ${esc(shortHead(head))}" loading="lazy"></p>`)
    .join("");

  const body = `<p class="crumbs"><a href="/">Pasty</a> › Cambridge IGCSE Biology 0610 › ${esc(topic)}</p>
<h1>${esc(shortHead(head))}</h1>
<p class="crumbs">${esc(metaLine)}</p>
<div class="card"><h2>Question</h2><p class="stem">${rich(q.stem)}</p>${stemImages}${optionsHtml}</div>
${schemeText || schemeImages ? `<div class="card"><h2>Mark scheme</h2>${schemeText ? `<p>${rich(schemeText)}</p>` : ""}${schemeImages}</div>` : ""}
${q.examiner_notes ? `<div class="card"><h2>Explanation</h2><p>${rich(q.examiner_notes)}</p></div>` : ""}
<div class="card"><h2>Practise it</h2><p>Answer this question and get it marked instantly, with the mark scheme on every written question.</p><p><a class="cta" href="/try">Try it free</a></p></div>`;

  const dir = join(OUT, "q", code);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), pageHtml({ title, description, canonical: `${SITE}/q/${code}/`, body }));
  urls.push(`${SITE}/q/${code}/`);
  written++;
}

for (const [reason, n] of [...counts].sort((a, b) => b[1] - a[1])) log(`held back - ${reason}: ${n}`);
log(`question pages written: ${written} (of ${rows.length} published)`);

// A run that writes far fewer pages than the last one is the same failure as the empty sitemap in
// miniature: the deploy looks fine and the site quietly loses its indexed pages. Compare against the
// committed baseline and refuse to deploy a collapse.
const baselineFile = new URL("./seo-prerender.baseline.json", import.meta.url);
let baseline = 0;
try {
  baseline = Number(JSON.parse(readFileSync(baselineFile, "utf8")).pages) || 0;
} catch {
  log("WARNING: scripts/seo-prerender.baseline.json is missing or unreadable; only an empty run can fail the build.");
}
const floor = Math.floor(baseline * 0.9);
if (written === 0 || (baseline > 0 && written < floor)) {
  console.error(
    `[seo] FAILED: ${written} question pages written, but the baseline is ${baseline} (floor ${floor}). ` +
      "Something dropped pages: a status change, a failed read, or a column that moved."
  );
  console.error("[seo] Fix the cause. To accept a deliberate drop, lower \"pages\" in scripts/seo-prerender.baseline.json in the same commit.");
  process.exit(1);
}
if (written > baseline) {
  log(`note: ${written} pages, baseline ${baseline} - raise \"pages\" in scripts/seo-prerender.baseline.json to move the floor up.`);
}

writeCrawlerFiles(urls);
