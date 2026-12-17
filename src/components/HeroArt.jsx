// The hero's visual: the product itself, arranged ten different ways so the owner can pick a shape.
//
// Every screen inside these compositions is a screenshot of the live site taken at 390 wide (the result card is
// the result screen that ships in this same change), cropped to the page area. Nothing here is drawn: no invented
// status bar, no made-up score, no brand marks. The frames are CSS.
//
// Mobile first. The composition starts under the button and is allowed to run past the bottom of the viewport;
// what must never move below the fold at 390 is the button itself.

import HeroCards from "./HeroCards";

const SCREENS = {
  question: {
    src: "/landing/hero-question.webp",
    alt: "A past-paper question on a phone with its mark scheme underneath.",
  },
  ai: {
    src: "/landing/hero-ai.webp",
    alt: "Pasty AI marking a written answer, with the points it credited.",
  },
  dashboard: {
    src: "/landing/hero-dashboard.webp",
    alt: "The dashboard chapter mastery card, weakest chapter first.",
  },
  figure: { src: "/landing/hero-fig.webp", alt: "A question built around a printed diagram." },
  tick: { src: "/landing/hero-tick.webp", alt: "A tick-the-table question, answered and marked." },
  attempt: { src: "/landing/hero-try.webp", alt: "Free practice, question one of five." },
  table: { src: "/landing/hero-table.webp", alt: "A complete-the-table question on meiosis and mitosis." },
  scheme: { src: "/landing/hero-scheme.webp", alt: "A written answer next to the mark scheme for it." },
  daily: { src: "/landing/hero-daily.webp", alt: "The daily streak and chapter mastery cards on the dashboard." },
  check: { src: "/landing/hero-check.webp", alt: "A tick-the-table answer marked correct." },
  result: {
    src: "/landing/hero-result.webp",
    alt: "The result screen: 2 out of 5, 40% correct, and the chapters the marks went in.",
  },
};

export const HERO_CONCEPTS = [
  "fan",
  "marking",
  "dodo",
  "deck",
  "wall",
  "reveal",
  "verdict",
  "cascade",
  "window",
  "scatter",
  "strip",
  "orbit",
  "tear",
];

function Shot({ screen, w, h, className = "", style }) {
  const { src, alt } = SCREENS[screen];
  return (
    <div
      className={`overflow-hidden rounded-[16px] border border-border/60 bg-white shadow-[0_22px_45px_-24px_rgba(15,23,42,0.45)] ${className}`}
      style={{ width: w, height: h, ...style }}
    >
      <img src={src} alt={alt} className="block h-auto select-none" style={{ width: w }} draggable={false} />
    </div>
  );
}

// A card with its face down: the same stock as a screen card, no content.
function FaceDown({ w, h, className = "", style }) {
  return (
    <div
      className={`rounded-[16px] border border-border/60 bg-card shadow-[0_22px_45px_-24px_rgba(15,23,42,0.35)] ${className}`}
      style={{ width: w, height: h, ...style }}
    >
      <div className="m-[10px] h-[calc(100%-20px)] rounded-[10px] border border-border/40 bg-muted/40" />
    </div>
  );
}

export default function HeroArt({ concept = "deck", cta = null }) {
  const shell = "relative mx-auto w-full max-w-[560px]";

  // K. Five cards: the marking screen in the middle, four question formats beside it, the lab underneath.
  // "dodo" and "marking" are the two names this composition was tried under before the owner settled it.
  if (concept === "fan" || concept === "dodo" || concept === "marking") return <HeroCards />;

  // A. the deck: a hand of cards, one face up.
  if (concept === "deck") {
    return (
      <div className={`${shell} h-[430px]`}>
        <FaceDown w={214} h={306} className="absolute left-0 top-[50px] -rotate-[14deg]" />
        <FaceDown w={214} h={306} className="absolute right-0 top-[36px] rotate-[13deg]" />
        <FaceDown w={204} h={296} className="absolute left-1/2 top-[22px] -translate-x-1/2 -rotate-[2deg]" />
        <Shot
          screen="question"
          w={248}
          h={344}
          className="absolute left-1/2 top-[42px] -translate-x-1/2 rotate-[1deg]"
        />
      </div>
    );
  }

  // B. the wall: a mosaic of real question cards, fading at the edges.
  if (concept === "wall") {
    const order = ["question", "tick", "figure", "ai", "table", "check", "scheme", "attempt"];
    return (
      <div className={shell}>
        <p className="mb-3 text-center text-sm text-muted-foreground">1,312 past-paper questions inside.</p>
        <div className="relative h-[330px] overflow-hidden [mask-image:radial-gradient(ellipse_at_center,black_38%,transparent_78%)]">
          <div className="absolute left-[-38px] top-[-10px] grid w-[470px] grid-cols-4 gap-2">
            {Array.from({ length: 20 }, (_, i) => (
              <Shot key={i} screen={order[i % order.length]} w={110} h={150} className="rounded-[8px]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // C. the reveal: one question, and the mark scheme arriving over it.
  if (concept === "reveal") {
    return (
      <div className={`${shell} h-[430px]`}>
        <Shot
          screen="ai"
          w={264}
          h={372}
          className="absolute left-1/2 top-0 -translate-x-1/2 -rotate-[2deg]"
        />
        <Shot
          screen="scheme"
          w={236}
          h={188}
          className="absolute left-[38%] top-[210px] rotate-[4deg] shadow-[0_28px_60px_-22px_rgba(15,23,42,0.5)]"
        />
      </div>
    );
  }

  // D. the verdict: the result screen is the hero object.
  if (concept === "verdict") {
    return (
      <div className={`${shell} h-[430px]`}>
        <Shot screen="result" w={302} h={424} className="absolute left-1/2 top-0 -translate-x-1/2" />
      </div>
    );
  }

  // E. the cascade: screens receding along a diagonal, running off the corner.
  if (concept === "cascade") {
    return (
      <div className={`${shell} h-[440px] overflow-hidden`}>
        <Shot screen="question" w={206} h={318} className="absolute left-[-7%] top-[-6px] -rotate-[4deg]" />
        <Shot screen="dashboard" w={176} h={272} className="absolute left-[25%] top-[116px] rotate-[2deg]" />
        <Shot screen="tick" w={148} h={228} className="absolute left-[50%] top-[226px] -rotate-[2deg]" />
        <Shot screen="figure" w={124} h={192} className="absolute left-[71%] top-[326px] rotate-[4deg]" />
      </div>
    );
  }

  // F. the window: one screen large enough that the page edge crops it.
  if (concept === "window") {
    return (
      <div className={`${shell} h-[420px] overflow-hidden rounded-t-[22px]`}>
        <Shot
          screen="ai"
          w={470}
          h={420}
          className="absolute left-[-40px] top-[-58px] rounded-t-[22px] rounded-b-none border-x-0 shadow-none"
        />
      </div>
    );
  }

  // G. the scatter: screens dropped like photographs.
  if (concept === "scatter") {
    return (
      <div className={`${shell} h-[450px]`}>
        <Shot screen="figure" w={158} h={240} className="absolute left-[-6%] top-[6px] -rotate-[9deg]" />
        <Shot screen="tick" w={150} h={228} className="absolute left-[34%] top-[-4px] rotate-[5deg]" />
        <Shot screen="question" w={162} h={246} className="absolute left-[58%] top-[40px] -rotate-[4deg]" />
        <Shot screen="ai" w={150} h={228} className="absolute left-[8%] top-[186px] rotate-[7deg]" />
        <Shot screen="dashboard" w={156} h={238} className="absolute left-[42%] top-[196px] -rotate-[6deg]" />
        <Shot screen="check" w={140} h={212} className="absolute left-[72%] top-[236px] rotate-[9deg]" />
      </div>
    );
  }

  // H. the strip: two columns of screens running off the top and bottom.
  if (concept === "strip") {
    const colA = ["question", "tick", "dashboard"];
    const colB = ["ai", "figure", "table"];
    return (
      <div
        className={`${shell} h-[440px] overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_16%,black_84%,transparent)]`}
      >
        <div className="absolute left-[6%] top-[-58px] flex flex-col gap-3">
          {colA.map((s) => (
            <Shot key={s} screen={s} w={162} h={248} />
          ))}
        </div>
        <div className="absolute left-[52%] top-[-150px] flex flex-col gap-3">
          {colB.map((s) => (
            <Shot key={s} screen={s} w={162} h={248} />
          ))}
        </div>
      </div>
    );
  }

  // I. the orbit: the button sits at the centre of the product.
  if (concept === "orbit") {
    return (
      <div className={`${shell} h-[400px]`}>
        <Shot screen="figure" w={88} h={120} className="absolute left-[-4%] top-[24%] -rotate-[18deg]" />
        <Shot screen="tick" w={92} h={126} className="absolute left-[7%] top-[4%] -rotate-[11deg]" />
        <Shot screen="question" w={100} h={138} className="absolute left-[35%] top-[-6%] -rotate-[2deg]" />
        <Shot screen="ai" w={92} h={126} className="absolute left-[63%] top-[4%] rotate-[10deg]" />
        <Shot screen="dashboard" w={88} h={120} className="absolute left-[78%] top-[24%] rotate-[17deg]" />
        <div className="absolute left-1/2 top-[58%] w-[310px] -translate-x-1/2 whitespace-nowrap">{cta}</div>
      </div>
    );
  }

  // J. the tear: the top layer is peeled back along a diagonal.
  if (concept === "tear") {
    return (
      <div className={`${shell} h-[440px]`}>
        <Shot screen="scheme" w={286} h={410} className="absolute left-1/2 top-[6px] -translate-x-1/2" />
        <Shot
          screen="question"
          w={286}
          h={410}
          className="absolute left-1/2 top-[6px] -translate-x-1/2"
          style={{ clipPath: "polygon(0 0, 100% 0, 100% 52%, 0 100%)" }}
        />
        {/* the fold: a soft shadow along the tear, and the underside of the peeled corner */}
        <div
          className="pointer-events-none absolute left-1/2 top-[6px] h-[410px] w-[286px] -translate-x-1/2"
          style={{ clipPath: "polygon(0 100%, 100% 52%, 100% 56%, 0 100%)" }}
        >
          <div className="h-full w-full bg-gradient-to-r from-black/25 to-transparent" />
        </div>
        <div
          className="pointer-events-none absolute left-1/2 top-[6px] h-[410px] w-[286px] -translate-x-1/2"
          style={{ clipPath: "polygon(100% 52%, 100% 100%, 0 100%)" }}
        >
          <div className="h-full w-full bg-gradient-to-l from-black/10 to-transparent" />
        </div>
      </div>
    );
  }

  return null;
}
