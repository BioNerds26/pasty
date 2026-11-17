import { Component } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";

// Catches a crash anywhere inside it and shows a friendly screen with a reload button
// instead of a blank white page. (Class component: React only supports error boundaries this way.)
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error("Pasty crashed:", error, info?.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
        <div className="w-full max-w-sm rounded-2xl border border-border/60 bg-card p-8 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
            <TriangleAlert className="size-6" />
          </span>
          <h1 className="mt-5 text-xl font-semibold tracking-tight">Something went wrong</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Pasty hit an unexpected problem. Your saved answers are safe. Reload to get back to your practice.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            <RefreshCw className="size-4" /> Reload Pasty
          </button>
        </div>
      </div>
    );
  }
}
