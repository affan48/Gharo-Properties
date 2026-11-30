"use client";
import { Component, type ReactNode } from "react";

/** Contains failures in heavy client features (WebGL, maps) so the rest of the page keeps working. */
export default class ErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode; label?: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn(`[${this.props.label ?? "feature"}] disabled after error:`, (error as Error)?.message);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
