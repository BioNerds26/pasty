// src/lib/retry.js
//
// One automatic retry for a read that a single dropped request should not be able to fail.
// Small on purpose: no backoff ladder, no queue, just one more attempt after a short wait.
// The wait is injectable so the behaviour can be tested without real timers.

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// task: () => Promise<value>. Throws the last error if both attempts fail.
export async function withOneRetry(task, { delayMs = 600, onRetry, sleep = defaultSleep } = {}) {
  try {
    return await task();
  } catch (firstError) {
    // A broken logger must never stop the retry.
    try {
      onRetry?.(firstError);
    } catch {
      /* ignore */
    }
    await sleep(delayMs);
    return task();
  }
}
