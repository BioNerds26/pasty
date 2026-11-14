import { ArrowRight } from "lucide-react";
import { Link, Route, Routes } from "react-router-dom";

import Navbar from "./components/Navbar";

function Home() {
  return (
    <section className="flex flex-col items-center py-24 text-center">
      <span className="mb-4 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
        Cambridge 0610 · Edexcel 4BI1
      </span>
      <h1 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
        Master IGCSE Biology, one question at a time.
      </h1>
      <p className="mt-4 max-w-xl text-muted-foreground">
        Classified questions, past papers, video explanations, and a revision
        plan built around your weak spots.
      </p>
      <Link
        to="/practice"
        className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
      >
        Start practicing <ArrowRight className="size-4" />
      </Link>
    </section>
  );
}

function Placeholder({ title }) {
  return (
    <div className="rounded-xl border border-border bg-card p-10 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Coming in a later phase.</p>
    </div>
  );
}

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<Placeholder title="Dashboard" />} />
          <Route path="/practice" element={<Placeholder title="Practice" />} />
          <Route path="/revision" element={<Placeholder title="Revision" />} />
          <Route path="/login" element={<Placeholder title="Log in" />} />
          <Route path="*" element={<Placeholder title="Page not found" />} />
        </Routes>
      </main>
    </div>
  );
}
