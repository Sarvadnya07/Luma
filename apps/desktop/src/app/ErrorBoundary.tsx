import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error("[ErrorBoundary] Uncaught UI error:", error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex-1 h-full w-full flex flex-col items-center justify-center p-8 text-center bg-[#FAF7F2] dark:bg-[#141312] text-[#1C1917] dark:text-[#F5F1EA]"
        >
          <div className="max-w-md rounded-2xl border border-[#DDD5C7] dark:border-[#38332E] bg-white dark:bg-[#1E1C1A] p-6 shadow-md space-y-4">
            <AlertTriangle className="w-8 h-8 text-amber-600 dark:text-amber-400 mx-auto" />
            <h2 className="font-serif text-lg font-bold">
              {this.props.fallbackTitle || "Something went wrong"}
            </h2>
            <p className="text-xs text-[#78716C] dark:text-[#A8A29E] break-words">
              {this.state.error?.message || "An unexpected rendering error occurred."}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#18181B] text-white text-xs font-medium hover:bg-[#27272A] dark:bg-[#F2C14E] dark:text-[#141312] dark:hover:bg-[#FFD66E] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
