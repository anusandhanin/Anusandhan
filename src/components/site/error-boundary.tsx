import { Component, type ReactNode } from "react";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import { ErrorState } from "@/components/ui/state";
import { supabase } from "@/integrations/supabase/client";

type Props = {
  children: ReactNode;
  /** Optional context label passed to error reporting. */
  boundary?: string;
  /** Custom fallback render. Receives error and a reset callback. */
  fallback?: (error: Error, reset: () => void) => ReactNode;
};

type State = { error: Error | null };

/**
 * App-level React error boundary. Wraps route content inside the shell so
 * a render crash in one module never blanks the whole app.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    const componentStack = info.componentStack ?? "";
    const origin = componentStack
      .split("\n")
      .map((line) => line.trim())
      .find(Boolean)
      ?.replace(/^at\s+/, "") ?? "unknown component";

    const timestamp = new Date().toISOString();
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      console.error("[P0][ReactErrorBoundary]", {
        boundary: this.props.boundary || "react_error_boundary",
        origin,
        message: error.message,
        stack: error.stack,
        componentStack,
        currentRoute: window.location.href,
        currentUser: data.session?.user ? { id: data.session.user.id, email: data.session.user.email ?? null } : null,
        sessionLookupError: sessionError?.message ?? null,
        timestamp,
      });
    }).catch((sessionError) => {
      console.error("[P0][ReactErrorBoundary]", {
        boundary: this.props.boundary || "react_error_boundary",
        origin,
        message: error.message,
        stack: error.stack,
        componentStack,
        currentRoute: window.location.href,
        currentUser: null,
        sessionLookupError: sessionError instanceof Error ? sessionError.message : String(sessionError),
        timestamp,
      });
    });

    try {
      reportLovableError(error, {
        boundary: this.props.boundary || "react_error_boundary",
        origin,
        componentStack: componentStack || undefined,
      });
    } catch {
      // Reporting must never re-throw.
    }
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      if (this.props.fallback) return this.props.fallback(this.state.error, this.reset);
      return (
        <div className="min-h-[50vh] grid place-items-center">
          <ErrorState
            title="This section didn't load"
            description="A rendering error was caught before it broke the app. You can retry without leaving the page."
            onRetry={this.reset}
          />
        </div>
      );
    }
    return this.props.children;
  }
}
