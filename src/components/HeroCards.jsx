// The hero: five cards, the marking screen in the middle.
//
// Every card holds a whole screen of the live app, 390 by 700, scaled to the card and nothing cut off it: the
// app's own header at the top, the screen running to its bottom edge, and the card keeping the screen's shape.
// Nothing is cropped at any edge. The centre card is the Pasty AI marking screen, and it is the largest card and
// the only one that has to be read: at 340 wide the scale is 87 percent, so the app's 16 px body text lands at
// about 14 px, which reads at 100 percent zoom. Below about 340 it stops reading, so 340 is the floor.
//
// The four cards beside it show four different kinds of question, in this order outward from the centre:
// the Paper 6 lab (left), multiple choice (right), tick the table (far left), fill the empty cells (far right).
// Each one shows half its width or less, so the group reads as one fan and not as five separate objects.
//
// At 390 five cards across would make the centre too small to read, so the centre card runs at 90 percent and
// the other four are thin edges showing above and below it.

import { IN_TESTING } from "../lib/statusLabels";

const SHOT = { w: 390, h: 700 };
const hOf = (w) => Math.round((w * SHOT.h) / SHOT.w);

const CARDS = {
  ai: {
    img: "/landing/screen-marking.webp",
    alt: "Pasty AI marking a written answer: 0 out of 2, the two mark-scheme points that were missed, and the student's answer.",
  },
  lab: {
    img: "/landing/screen-lab.webp",
    alt: "The Paper 6 enzyme lab: two trials recorded at 10 and 20 degrees, the results table and the graph.",
  },
  mcq: {
    img: "/landing/screen-mcq.webp",
    alt: "A multiple-choice question built around a printed insect diagram, options A to D.",
  },
  tick: {
    img: "/landing/screen-tick.webp",
    alt: "A tick-the-table question on arthropods: two rows right, one wrong, two marks out of three.",
  },
  cells: {
    img: "/landing/screen-cells.webp",
    alt: "A fill-the-empty-cells question on a dichotomous key: five cells right in green, the last one wrong in red with the correct answer under it.",
  },
};

function Card({ card, w, className = "", style }) {
  return (
    <div
      className={`absolute overflow-hidden rounded-[20px] border border-border/60 bg-white shadow-[0_22px_44px_-26px_rgba(15,23,42,0.45)] ${className}`}
      style={{ width: w, height: hOf(w), ...style }}
    >
      <img
        src={CARDS[card].img}
        alt={CARDS[card].alt}
        width={w}
        height={hOf(w)}
        className="block select-none"
        style={{ width: w, height: hOf(w) }}
        draggable={false}
      />
    </div>
  );
}

// One line, above the cards, because the card it explains is above the fold and the caveat has to be
// too: the fan shows the Paper 6 lab, and the lab is not open to students yet. One line only - a caveat
// said twice reads as boilerplate.
function InTestingLine() {
  return (
    <p className="mb-3 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
      {IN_TESTING} · Paper 6 · the enzyme and temperature lab
    </p>
  );
}

// 390: the centre card near full width, four thin edges above and below it.
function Phone() {
  return (
    <div className="relative mx-auto h-[660px] w-[358px]">
      <Card card="tick" w={352} className="left-1/2 top-[-10px] z-0 -translate-x-1/2 rotate-[0.9deg]" />
      <Card card="cells" w={352} className="left-1/2 top-[26px] z-[1] -translate-x-1/2 -rotate-[0.7deg]" />
      <Card card="lab" w={352} className="left-1/2 top-[-4px] z-10 -translate-x-1/2 -rotate-[0.5deg]" />
      <Card card="mcq" w={352} className="left-1/2 top-[20px] z-[11] -translate-x-1/2 rotate-[0.4deg]" />
      <Card card="ai" w={352} className="left-1/2 top-[8px] z-20 -translate-x-1/2" />
    </div>
  );
}

// 1280: five cards, the centre one largest, each side card showing half its width or less.
function Wide() {
  return (
    <div className="relative mx-auto h-[640px] w-[820px]">
      <Card card="tick" w={220} className="bottom-[12px] left-0 z-0 origin-bottom rotate-[6deg]" />
      <Card card="cells" w={220} className="bottom-[12px] right-0 z-0 origin-bottom -rotate-[6deg]" />
      <Card card="lab" w={280} className="bottom-[9px] left-[90px] z-10 origin-bottom rotate-[3.5deg]" />
      <Card card="mcq" w={280} className="bottom-[9px] right-[90px] z-10 origin-bottom -rotate-[3.5deg]" />
      <Card card="ai" w={340} className="bottom-0 left-1/2 z-20 -translate-x-1/2" />
    </div>
  );
}

export default function HeroCards() {
  return (
    <div className="mx-auto w-full">
      <InTestingLine />
      <div className="lg:hidden"><Phone /></div>
      <div className="hidden justify-center lg:flex"><Wide /></div>
    </div>
  );
}
