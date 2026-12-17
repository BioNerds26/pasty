// tests/copyClaims.test.mjs
// node --test tests/copyClaims.test.mjs
//
// The video claim. Pasty has a video explanation on a small share of its questions, and the old
// copy said "a video walkthrough for every one" on the landing page, "on every question" in the
// welcome card and the upgrade list, and "for every missed question" in the parent report. A
// student who signs up on that sentence and finds no video has been sold something.
//
// So: a video is on selected questions, the mark scheme is on every written question, and "every"
// never appears next to video. This test fails if it comes back.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as CLAIMS from "../src/lib/copyClaims.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const BANNED = [/every question/i, /every one/i, /every missed/i, /all questions/i, /each question/i];
// The Arabic copy was written separately from the English, so it gets its own list: "a video for any
// question answered wrong" was on the public parent report, the page a parent opens from a link.
const AR_BANNED = [/أي سؤال/, /كل سؤال/, /لكل سؤال/, /كل الاسئلة/, /كل الأسئلة/, /أي أسئلة/];
const mentionsVideo = (s) => /video|فيديو/i.test(s);

test("no exported string puts 'every' next to a video, in English or Arabic", () => {
  for (const [name, value] of Object.entries(CLAIMS)) {
    if (typeof value !== "string" || !mentionsVideo(value)) continue;
    for (const banned of BANNED) assert.doesNotMatch(value, banned, `${name} claims too much: ${banned}`);
    for (const banned of AR_BANNED) assert.doesNotMatch(value, banned, `${name} claims too much in Arabic: ${banned}`);
  }
});

test("the copy still says videos exist, on selected questions", () => {
  assert.match(CLAIMS.VIDEO_SELECTED, /selected questions/);
  assert.match(CLAIMS.VIDEO_FEATURE_TEXT, /video explanation/i);
  assert.match(CLAIMS.VIDEO_PLAN_ITEM, /video/i);
  assert.match(CLAIMS.WELCOME_VIDEO_TEXT, /mark scheme/i);
});

test("the public parent report uses the shared Arabic strings", () => {
  const report = fs.readFileSync(path.join(ROOT, "src/pages/ParentPublicReport.jsx"), "utf8");
  assert.match(report, /AR_VIDEO_PRO_ITEM/);
  assert.match(report, /AR_PARENT_VIDEO_NOTE/);
  assert.match(CLAIMS.AR_VIDEO_PRO_ITEM, /أسئلة مختارة/);
});

test("the mark scheme claim is scoped to written questions", () => {
  assert.match(CLAIMS.SCHEME_EVERY, /every written question/);
});

test("no string promises a mark scheme for a question that has none", () => {
  // questions.mark_scheme is null on every MCQ row: the app marks those itself. A parent who reads
  // "the mark scheme for the questions your child missed" after a week of multiple choice finds
  // nothing, which is the same defect the video sentence had.
  const EN = /mark schemes?/i;
  const EN_OK = /written|where there is one|where one exists|where one has been recorded/i;
  const AR = /مارك سكيم/;
  const AR_OK = /المكتوبة|لما يكون|لو فيه/;
  for (const [name, value] of Object.entries(CLAIMS)) {
    if (typeof value !== "string") continue;
    if (EN.test(value)) assert.match(value, EN_OK, `${name} must say which questions carry a mark scheme`);
    if (AR.test(value)) assert.match(value, AR_OK, `${name} must say which questions carry a mark scheme (Arabic)`);
  }
});

test("no line of the app promises a video on every question", () => {
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(jsx?|html)$/.test(entry.name)) files.push(full);
    }
  };
  walk(path.join(ROOT, "src"));
  files.push(path.join(ROOT, "index.html"));

  const offences = [];
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    text.split("\n").forEach((line, i) => {
      if (!mentionsVideo(line)) return;
      for (const banned of BANNED) {
        if (banned.test(line)) offences.push(`${path.relative(ROOT, file)}:${i + 1} ${banned} :: ${line.trim().slice(0, 120)}`);
      }
      for (const banned of AR_BANNED) {
        if (banned.test(line)) offences.push(`${path.relative(ROOT, file)}:${i + 1} ${banned} :: ${line.trim().slice(0, 120)}`);
      }
    });
  }
  assert.deepEqual(offences, []);
});

test("no shipped string carries an instruction meant for whoever runs the site", () => {
  // Found by sweeping every quoted string for owner notes: a student was being told to "ask the site
  // owner to run supabase/profile-settings.sql", and the Arabic Pro list carried "(remove this line
  // if the videos are not ready yet)". Both are notes to a developer rendered to a person.
  const banned = [/site owner/i, /supabase\/[\w.-]+\.sql/i, /run the (sql|migration)/i, /\(remove this line/i];
  const offences = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(jsx?)$/.test(entry.name) && !full.includes(`${path.sep}admin${path.sep}`)) {
        // Admin screens may tell whoever runs the site what to run. Students and parents must not.
        const text = fs.readFileSync(full, "utf8");
        for (const line of text.split("\n")) {
          if (line.trim().startsWith("//")) continue;
          for (const re of banned) {
            if (re.test(line)) offences.push(`${path.relative(ROOT, full)} :: ${line.trim().slice(0, 120)}`);
          }
        }
      }
    }
  };
  walk(path.join(ROOT, "src"));
  assert.deepEqual(offences, []);
});

test("the four sentences the audit found are gone", () => {
  const gone = [
    "with a video walkthrough for every one",
    "Video explanations on every question",
    "for every missed question",
    "Master IGCSE Biology with Video-Guided Past Papers",
  ];
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(jsx?|html)$/.test(entry.name)) files.push(full);
    }
  };
  walk(path.join(ROOT, "src"));
  files.push(path.join(ROOT, "index.html"));
  const all = files.map((f) => fs.readFileSync(f, "utf8")).join("\n");
  for (const phrase of gone) assert.equal(all.includes(phrase), false, `still there: ${phrase}`);
});

test("the guest results card promises only what that screen has shown", () => {
  // The card sits under the answers the visitor has just been given, so every clause in it is a claim about
  // what they can see on the same page. It lives in copyClaims so the sweeps above reach it: an inline string
  // here is how the word الشرح survived nine other fixes while reading as a video promise.
  const page = fs.readFileSync(path.join(ROOT, "src/pages/GuestPractice.jsx"), "utf8");
  assert.match(page, /GUEST_RESULTS_SIGNUP_AR/, "the Arabic card must use the shared string");
  assert.match(page, /GUEST_RESULTS_SIGNUP_EN/, "the English card must use the shared string");
  assert.equal(page.includes("الشرح"), false, "the results card still says الشرح");

  assert.match(CLAIMS.GUEST_RESULTS_SIGNUP_EN, /right answer behind each miss/);
  assert.match(CLAIMS.GUEST_RESULTS_SIGNUP_AR, /الإجابة الصح ورا كل غلطة/);
  assert.match(CLAIMS.GUEST_RESULTS_SIGNUP_EN, /mark scheme on written questions/);
  assert.match(CLAIMS.GUEST_RESULTS_SIGNUP_AR, /مارك سكيم الأسئلة المكتوبة/);
  assert.doesNotMatch(CLAIMS.GUEST_RESULTS_SIGNUP_EN, /video|فيديو/i);
  assert.doesNotMatch(CLAIMS.GUEST_RESULTS_SIGNUP_AR, /video|فيديو/i);
});
