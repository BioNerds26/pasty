import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The service worker's cache name comes from the build, not from a constant someone remembers to
// edit. Without this a deploy can leave a returning browser booting the previous bundle: the cache
// keeps its name, the saved page keeps pointing at asset names that are already saved, and nothing
// ever asks the network. The hash below covers every file in the build, so any deploy produces a
// new cache name, and the worker deletes the old caches when it activates.
function serviceWorkerVersion() {
  return {
    name: "pasty-service-worker-version",
    apply: "build",
    closeBundle() {
      const outDir = "dist";
      const files = [];
      const walk = (dir) => {
        for (const name of readdirSync(dir)) {
          const full = join(dir, name);
          if (statSync(full).isDirectory()) walk(full);
          else if (full !== join(outDir, "sw.js")) files.push(full);
        }
      };
      walk(outDir);
      const hash = createHash("sha256");
      for (const file of files.sort()) {
        hash.update(relative(outDir, file));
        hash.update(readFileSync(file));
      }
      const version = hash.digest("hex").slice(0, 12);

      const swPath = join(outDir, "sw.js");
      const source = readFileSync(swPath, "utf8");
      if (!source.includes("__BUILD_VERSION__")) {
        throw new Error("sw.js has no __BUILD_VERSION__ placeholder: the cache would never change");
      }
      writeFileSync(swPath, source.replaceAll("__BUILD_VERSION__", version));
      console.log(`service worker cache version: ${version}`);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorkerVersion()],
});
