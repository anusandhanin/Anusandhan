import { Component, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";

type State = { err: Error | null };

/**
 * Small error boundary for isolated views. Prevents a rendering error
 * (bad icon, missing component, undefined element) from taking down the
 * entire app; shows a friendly fallback and logs to console.
 */
export class SectionErrorBoundary extends Component<
  { children: ReactNode; label?: string; className?: string },
  State
> {
  state: State = { err: null };
  static getDerivedStateFromError(err: Error): State { return { err }; }
  componentDidCatch(err: Error) {
    console.error(`[SectionErrorBoundary${this.props.label ? ` · ${this.props.label}` : ""}]`, err);
  }
  reset = () => this.setState({ err: null });
  render() {
    if (this.state.err) {
      return (
        <div className={`rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-center ${this.props.className ?? ""}`}>
          <AlertTriangle className="mx-auto mb-2 size-6 text-destructive" />
          <h3 className="font-heading text-base font-bold">Something went wrong loading this section.</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">{this.state.err.message}</p>
          <button onClick={this.reset} className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border text-xs font-semibold hover:bg-surface">
            Try again
          </button>
        </div>
      );
    }
    return <>{this.props.children}</>;
  }
}
