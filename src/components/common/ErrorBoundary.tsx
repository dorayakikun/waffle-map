import * as React from "react";

const ErrorFallback = React.lazy(() =>
  import("./ErrorFallback").then((m) => ({ default: m.ErrorFallback })),
);

type Props = {
  children: React.ReactNode;
  fallback?: React.ReactNode;
};

type State = {
  hasError: boolean;
  error: Error | null;
};

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <React.Suspense fallback={null}>
          <ErrorFallback
            message={this.state.error?.message ?? "An unexpected error occurred"}
            onReset={this.handleReset}
          />
        </React.Suspense>
      );
    }

    return this.props.children;
  }
}
