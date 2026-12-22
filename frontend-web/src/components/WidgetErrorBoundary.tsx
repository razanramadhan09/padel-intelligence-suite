"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface BoundaryInnerProps {
  children: ReactNode;
  minHeightClass?: string;
  title: string;
  body: string;
  retryLabel: string;
}

interface BoundaryInnerState {
  hasError: boolean;
}

class WidgetErrorBoundaryInner extends Component<
  BoundaryInnerProps,
  BoundaryInnerState
> {
  state: BoundaryInnerState = { hasError: false };

  static getDerivedStateFromError(): BoundaryInnerState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error handled locally via fallback UI to isolate widget failures.
  }

  private handleReset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className={`flex flex-col items-center justify-center rounded-md border border-hairline bg-canvas p-5 text-center ${
          this.props.minHeightClass ?? "min-h-[220px]"
        }`}
      >
        <AlertCircle
          className="h-5 w-5 shrink-0 text-error"
          aria-hidden="true"
        />
        <p className="mt-2 text-sm font-semibold text-ink">
          {this.props.title}
        </p>
        <p className="mt-1 max-w-prose text-xs leading-relaxed text-ink-muted">
          {this.props.body}
        </p>
        <button
          type="button"
          onClick={this.handleReset}
          className="mt-3.5 inline-flex min-h-[44px] items-center justify-center rounded-md border border-control bg-surface px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
        >
          {this.props.retryLabel}
        </button>
      </div>
    );
  }
}

export function WidgetErrorBoundary({
  children,
  minHeightClass,
}: {
  children: ReactNode;
  minHeightClass?: string;
}) {
  const { t } = useLanguage();
  return (
    <WidgetErrorBoundaryInner
      minHeightClass={minHeightClass}
      title={t.errors.widgetErrorTitle}
      body={t.errors.widgetErrorBody}
      retryLabel={t.errors.widgetRetry}
    >
      {children}
    </WidgetErrorBoundaryInner>
  );
}
