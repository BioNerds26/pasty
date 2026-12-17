// tests/dashboardGreeting.test.mjs
// node --test tests/dashboardGreeting.test.mjs
//
// Dodo's line sits in a bubble whose tail points at her beak, and the tail is drawn only when she is
// actually standing there. With her switch off, or on a page she does not appear on, the greeting is
// a plain card and a tail would point at nothing.
//
// Both answers come from one hook. A hook that runs below the dashboard's loading and error returns
// renders fewer hooks on the skeleton than on the loaded page, which is React #310, and that crash
// took the dashboard down for every student while the suite stayed green because nothing looked at
// the component at all. These cases pin the rule, the tail's condition, and the hook's position.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { mascotStateFor } from "../src/lib/mascot.js";

const dashboard = readFileSync(new URL("../src/pages/Dashboard.jsx", import.meta.url), "utf8");

// ---------- the rule: her switch, the page list, nothing else ----------

test("she stands on the dashboard when her switch is on", () => {
  assert.deepEqual(mascotStateFor(true, "/dashboard"), { show: true, quiet: false, mode: "full" });
});

test("her switch off means no owl and so no tail", () => {
  assert.equal(mascotStateFor(false, "/dashboard").show, false);
});

test("a page she does not stand on shows nothing even with the switch on", () => {
  assert.equal(mascotStateFor(true, "/admin").show, false);
  assert.equal(mascotStateFor(true, "/try").show, false);
});

test("a quiet page keeps her standing but silent", () => {
  const state = mascotStateFor(true, "/practice/session");
  assert.equal(state.show, true);
  assert.equal(state.quiet, true);
});

test("a query string or a trailing slash does not change the answer", () => {
  assert.equal(mascotStateFor(true, "/dashboard/?tab=1").show, true);
  assert.equal(mascotStateFor(true, "/dashboard/?tab=1").quiet, false);
});

// ---------- the component: the hook runs above the early returns ----------

// Everything from the dashboard's own opening line onwards. The file has one default export, so the
// first two-space-indented `if (` after it is the first early return in the component.
function dashboardBody() {
  const start = dashboard.indexOf("export default function Dashboard(");
  assert.notEqual(start, -1, "Dashboard.jsx still exports the Dashboard component");
  return dashboard.slice(start);
}

function firstEarlyReturn(body) {
  const match = body.match(/^ {2}if \(/m);
  assert.ok(match, "the dashboard still has its loading and error returns");
  return match.index;
}

// A hook call is `useSomething(`, which is how React and every hook in src/lib is named.
function hookCalls(body) {
  return [...body.matchAll(/(?:^|[^.\w$])(use[A-Z]\w*)\s*\(/g)].map((m) => ({
    name: m[1],
    index: m.index + m[0].indexOf(m[1]),
  }));
}

test("every hook in the dashboard runs before its first early return", () => {
  const body = dashboardBody();
  const early = firstEarlyReturn(body);
  const late = hookCalls(body).filter((hook) => hook.index > early);
  assert.deepEqual(
    late.map((hook) => hook.name),
    [],
    "a hook below the loading or error return changes the hook count between the skeleton and the " +
      "loaded page, and React throws #310 for it",
  );
});

test("the mascot state is read with the other hooks, not after the returns", () => {
  const body = dashboardBody();
  const early = firstEarlyReturn(body);
  const hooks = hookCalls(body);
  const mascot = hooks.find((hook) => hook.name === "useMascotState");
  assert.ok(mascot, "the dashboard asks useMascotState so the tail knows what to point at");
  assert.ok(
    mascot.index < early,
    "useMascotState is called above the loading and error returns",
  );
});

// ---------- the bubble: the tail follows her ----------

test("the tail is drawn only when she is on the page", () => {
  const tail = dashboard.indexOf("rounded-bl-sm");
  assert.notEqual(tail, -1, "the bubble still has its tail");

  const condition = dashboard.lastIndexOf("mascot.show", tail);
  assert.notEqual(condition, -1, "the tail's classes sit behind mascot.show");
  assert.ok(tail - condition < 400, "and in the same expression as the tail");
  assert.ok(
    dashboard.slice(condition, tail).includes("?"),
    "so the tail is one branch of mascot.show ? ... : ...",
  );
});

test("the bubble keeps her words, untyped and unstaged", () => {
  assert.match(dashboard, /greetingText\(greetingIndex, firstName\)/);
  assert.equal(dashboard.includes("typewriter"), false, "nothing types the greeting out");
});
