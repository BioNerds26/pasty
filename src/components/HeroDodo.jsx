// Concept eleven: Dodo in front of a small group of paper, each sheet a real piece of the product.
//
// The rule this layout is built to: at least one full line of question text must be readable in every card
// without zooming. That is why the cards are 1:1 crops of the live screens at 390 and not scaled screenshots.
// A scaled screenshot in a small frame is unreadable at any frame size: at 150 wide a whole question screen
// lands at about 5 px type. A 1:1 crop keeps the type at its real size and shows one thing well.
//
// That is also why there are three cards and not four. The tick grid and the table have short cells, so they
// pass at 150 wide. A question's own lines are ~330 px long, so a question card only passes at 300 wide. The
// matching card failed the test at any size I could give it and is not here.
//
// The lab is not a card. It is a band underneath, because it needs somewhere to live on this page before it
// opens. Both labs are still switched to "admins" in feature_flags, so the band says so plainly instead of
// showing a screen a student cannot open.

const CARDS = [
  {
    img: "/landing/card-question.webp",
    w: 300,
    h: 154,
    alt: "A real past-paper question, the key to the insect diagram, at full size.",
  },
  {
    img: "/landing/card-tick.webp",
    w: 120,
    h: 98,
    alt: "A tick-the-table answer: the ARACHNIDS column ticked.",
  },
  {
    img: "/landing/card-table.webp",
    w: 130,
    h: 124,
    alt: "Rows of a complete-the-table answer on meiosis and mitosis.",
  },
];

// Dodo's sprite sheet, frame 12: standing, facing the student, both eyes open. One frame is what a still
// needs; on the live page she is the same sprite the header already runs.
function Dodo({ size }) {
  return (
    <div
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        backgroundImage: "url(/mascot/owl-sprite.webp)",
        backgroundSize: `${size * 15}px ${size}px`,
        backgroundPosition: `${-12 * size}px 0`,
        backgroundRepeat: "no-repeat",
      }}
    />
  );
}

// Each card is a piece of white paper with a margin on the side Dodo stands on. The margin is what her body
// lands on, so the sheet in front of her is never covering another sheet's text.
function Card({ card, className, padLeft = 0, padRight = 0 }) {
  return (
    <div
      className={`absolute overflow-hidden rounded-xl border border-border/60 bg-white shadow-[0_18px_36px_-20px_rgba(15,23,42,0.45)] ${className}`}
      style={{
        width: card.w + padLeft + padRight,
        height: card.h + 16,
        paddingTop: 8,
        paddingLeft: padLeft,
        paddingRight: padRight,
      }}
    >
      <img
        src={card.img}
        alt={card.alt}
        width={card.w}
        height={card.h}
        className="block select-none"
        style={{ width: card.w, height: card.h }}
        draggable={false}
      />
    </div>
  );
}

export default function HeroDodo() {
  return (
    <div className="mx-auto w-full max-w-[560px]">
      <div className="relative mx-auto w-full max-w-[358px] lg:max-w-[460px]">
        <div className="relative h-[322px] w-full">
          {/* the question sheet sits alone at the top, nothing in front of its lines */}
          <Card card={CARDS[0]} className="left-1/2 top-0 -translate-x-1/2 -rotate-[1.2deg]" />

          {/* the two answer sheets sit beside her at the desk angles, blank margin towards her */}
          <Card card={CARDS[1]} padRight={24} className="left-[-4px] top-[180px] z-20 rotate-[6deg] lg:left-[40px]" />
          <Card card={CARDS[2]} padLeft={24} className="right-[-4px] top-[180px] z-20 -rotate-[6deg] lg:right-[40px]" />

          {/* Dodo in front of the group, standing on her own shadow */}
          <div
            aria-hidden="true"
            className="absolute left-1/2 top-[314px] z-20 h-3.5 w-28 -translate-x-1/2 rounded-full bg-slate-900/15 blur-[7px]"
          />
          <div className="absolute left-1/2 top-[186px] z-30 -translate-x-1/2">
            <Dodo size={128} />
          </div>
        </div>

        {/* the lab's own place, under the group, below the fold on a 390 phone */}
        <div className="mt-9 rounded-2xl border border-dashed border-border bg-card/70 px-3 py-2.5 lg:px-4 lg:py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            In testing · Paper 6
          </p>
          <p className="mt-0.5 text-[13px] font-semibold leading-tight">The enzyme and temperature lab</p>
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
            Set the temperature, read the instruments, build the table yourself.
          </p>
        </div>
      </div>
    </div>
  );
}
