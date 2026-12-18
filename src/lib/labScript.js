// src/lib/labScript.js
//
// Dodo's 80-second hook, as data, for every lab.
//
// The slot ships before the video exists: the script is written while the experiment is fresh, which
// is when it will be any good, and the page renders it as text with the timings. When the AI video
// arrives it goes in the same slot by filling videoUrl here, and nothing else changes.
//
// Two rules the script keeps, both from him: it poses the question and does not answer it, because
// it plays after the student's prediction and must not resolve it; and it never explains the method,
// because the measured effect of a walkthrough is that students then follow the walkthrough instead
// of the experiment.
export const DODO_SCRIPTS = {
  enzyme_lab: {
    title: "Why the enzyme stops working at 60 °C",
    seconds: 80,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      { at: "0-5s", line: "Water bath, one test tube, one stopwatch. That is the whole experiment." },
      { at: "5-18s", line: "You are going to heat starch and amylase at six temperatures, and time how long the starch takes to disappear. Ten degrees. Twenty. All the way to sixty." },
      { at: "18-32s", line: "Before you pressed start, you told me what you thought would happen. I am not going to tell you whether you were right. That is what the bench is for." },
      { at: "32-52s", line: "Here is the thing to watch. At first, hotter is faster: every ten degrees buys you less waiting. And then, somewhere on that scale, it stops being true." },
      { at: "52-68s", line: "One of your readings will not fit the others. That is not the video being sloppy. That is the experiment being honest with you." },
      { at: "68-80s", line: "So run it, read the stopwatch yourself, and see whether your guess survives." },
    ],
  },
  photosynthesis_lab: {
    title: "Why the rate stops rising",
    seconds: 80,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      { at: "0-5s", line: "A lamp, a beaker of pondweed, and something to count with." },
      { at: "5-18s", line: "You are going to move the lamp back, ten centimetres at a time, and count the bubbles coming off the plant in a minute." },
      { at: "18-30s", line: "You already told me what you expect. I am not saying whether you are right." },
      { at: "30-50s", line: "Watch what happens when the lamp gets far away. The count falls, and then it stops falling." },
      { at: "50-68s", line: "Something other than light has taken over. Your graph is going to show you exactly where." },
      { at: "68-80s", line: "Move the lamp. Count. See if your guess survives." },
    ],
  },
};

export function scriptFor(labKey) {
  return DODO_SCRIPTS[labKey] ?? null;
}

// Which lines of the script a student may see. Before the first run this is the hook's opening line
// and nothing else: the hook poses the question, and a hook that can be read in full before the bench
// is not a hook. After the first run the whole script is available.
export function visibleBeats(script, { unlocked = false, open = false } = {}) {
  if (!script) return [];
  // Locked is locked: "open" is the student's own toggle and it only exists once the run has happened,
  // so it must not be able to unlock the script.
  if (!unlocked) return script.beats.slice(0, 1);
  return open ? script.beats : [];
}
