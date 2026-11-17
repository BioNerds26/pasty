// One width for the top bar, the plan banner and the page, so their edges line up exactly.
// A running practice session is wider so the video can sit beside the question.
export const pageWidth = (pathname = "") =>
  `mx-auto w-full min-w-0 px-4 sm:px-6 lg:px-8 ${pathname.startsWith("/practice/session") ? "max-w-7xl" : "max-w-6xl"}`;
