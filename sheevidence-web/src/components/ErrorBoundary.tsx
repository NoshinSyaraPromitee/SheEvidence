import { Component, type ReactNode } from "react";
import { useLocation } from "react-router";
import { reportError } from "../lib/errors";
import { ErrorState } from "./ErrorState";

class Boundary extends Component<{ children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false };
  static getDerivedStateFromError() {
    return { crashed: true };
  }
  componentDidCatch(error: unknown) {
    reportError("crash", error);
  }
  render() {
    if (this.state.crashed) return <ErrorState kind="crash" onRetry={() => this.setState({ crashed: false })} />;
    return this.props.children;
  }
}

/** Catches a crash in one page and shows a friendly screen instead of a blank app. Resets when you move to another page. */
export default function ErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Boundary key={pathname}>{children}</Boundary>;
}