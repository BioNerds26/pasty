// tests/deployAssets.test.mjs
// node --test tests/deployAssets.test.mjs
//
// During a deploy window a browser can ask for a bundle from the previous build. public/_redirects
// sends every unknown path to index.html, so that request answered with 1,456 bytes of HTML and a
// four-hour cache header, and the page sat blank until the header expired. The middleware now turns
// an HTML answer under /assets/ into a 404 that is never cached, and public/_headers marks hashed
// assets immutable and the shell revalidated. These tests hold both halves in place.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { onRequest } from "../functions/_middleware.js";

// A context whose origin answers like the host does: real files by name, the shell for everything else.
function contextFor(pathname, files) {
  const url = new URL("https://pasty.site" + pathname);
  return {
    request: new Request(url),
    next: async () => {
      const file = files[url.pathname];
      if (file) {
        return new Response(file.body, {
          status: 200,
          headers: { "content-type": file.type, "cache-control": "public, max-age=14400, must-revalidate" },
        });
      }
      return new Response("<!doctype html><html><body>shell</body></html>", {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=14400, must-revalidate" },
      });
    },
  };
}

const realFiles = {
  "/assets/index-DvPa5Raj.js": { type: "application/javascript", body: "console.log(1)" },
  "/assets/index-AbCdEf12.css": { type: "text/css", body: "body{}" },
};

test("a hashed asset from an older build is a 404, not the app shell", async () => {
  const res = await onRequest(contextFor("/assets/index-OLDHASH99.js", realFiles));
  assert.equal(res.status, 404);
  assert.ok(!(res.headers.get("content-type") || "").includes("text/html"));
  assert.equal(res.headers.get("cache-control"), "no-store");
});

test("a missing asset is never cached by the browser or the edge", async () => {
  const res = await onRequest(contextFor("/assets/chunk-ThatNeverExisted.js", realFiles));
  assert.equal(res.status, 404);
  assert.equal(res.headers.get("cache-control"), "no-store");
});

test("a real asset is passed through untouched", async () => {
  const res = await onRequest(contextFor("/assets/index-DvPa5Raj.js", realFiles));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "application/javascript");
  assert.equal(await res.text(), "console.log(1)");
});

test("a real stylesheet under /assets/ is passed through", async () => {
  const res = await onRequest(contextFor("/assets/index-AbCdEf12.css", realFiles));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "text/css");
});

test("client-side routes still get the app shell", async () => {
  const res = await onRequest(contextFor("/dashboard", realFiles));
  assert.equal(res.status, 200);
  assert.ok((res.headers.get("content-type") || "").includes("text/html"));
  assert.ok((await res.text()).includes("shell"));
});

test("a parent report link still gets the app shell", async () => {
  const res = await onRequest(contextFor("/p/some-token", realFiles));
  assert.equal(res.status, 200);
  assert.ok((res.headers.get("content-type") || "").includes("text/html"));
});

test("pages.dev still redirects to the custom domain", async () => {
  const res = await onRequest({
    request: new Request("https://pasty-773.pages.dev/dashboard"),
    next: async () => new Response("should not be reached"),
  });
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("location"), "https://pasty.site/dashboard");
});

test("the cache policy file marks hashed assets immutable and the shell revalidated", () => {
  const headers = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");
  assert.match(headers, /^\/assets\/\*\n {2}Cache-Control: public, max-age=31536000, immutable$/m);
  assert.match(headers, /^\/index\.html\n {2}Cache-Control: public, max-age=0, must-revalidate$/m);
  assert.match(headers, /^\/\n {2}Cache-Control: public, max-age=0, must-revalidate$/m);
  // the parent report pages stay private
  assert.match(headers, /^\/p\/\*\n {2}X-Robots-Tag: noindex, nofollow$/m);
});
