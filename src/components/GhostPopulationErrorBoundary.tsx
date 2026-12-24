import { AlertTriangle, ArrowLeft } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  onBack: () => void;
}

interface State {
  hasError: boolean;
  message: string;
}

/** Isolates Ghost Population errors so the rest of EcoVerse keeps running unaffected. */
export class GhostPopulationErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Unexpected rendering error.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Ghost Population error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="topo-bg min-h-screen px-4 pb-20 pt-28 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl rounded-2xl border border-[#c0572b]/60 bg-[#1a2e28] p-8 text-[#f2e9cf]">
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-6 w-6 shrink-0 text-[#e8a33d]"
                aria-hidden="true"
              />
              <div>
                <h1 className="font-serif-display text-2xl">
                  Ghost Population could not load
                </h1>
                <p className="mt-2 text-sm text-[#9db5a8]">
                  {this.state.message} The rest of EcoVerse is still working normally.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    this.setState({ hasError: false, message: "" });
                    this.props.onBack();
                  }}
                  className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#e0c98a] px-4 py-2 text-xs font-bold text-[#0f241f] hover:bg-[#f2e9cf]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Return to EcoVerse</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}
