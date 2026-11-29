import { Component, type ErrorInfo, type ReactNode } from "react";
import { RecoveryScreen } from "@/components/RecoveryScreen";

interface Props {
  children: ReactNode;
  /** Shown instead of the children after an error, the recovery screen with the error by default. */
  fallback?: ReactNode;
}

interface State {
  caught?: { error: unknown };
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {};

  static getDerivedStateFromError(error: unknown): State {
    return { caught: { error } };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("ErrorBoundary caught an error:", error, info);
  }

  render(): ReactNode {
    const { caught } = this.state;

    if (!caught) {
      return this.props.children;
    }

    return this.props.fallback ?? <RecoveryScreen error={caught.error} />;
  }
}
