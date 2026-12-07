import React from "react";

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

/** Something failed: hot-orange outline, message, Retry button. */
export function ErrorState({ title = "Couldn't load this", message, onRetry, className }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={className}
      style={{
        border: "2px solid var(--r2-hot)",
        borderRadius: 20,
        padding: "24px",
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 10,
        color: "var(--r2-text)",
      }}
    >
      <h3 className="r2-display" style={{ margin: 0, fontSize: "var(--r2-fs-h2)", lineHeight: 1, textTransform: "uppercase" }}>
        {title}
      </h3>
      {message ? <p style={{ margin: 0, color: "var(--r2-muted)", fontSize: "var(--r2-fs-body)", fontWeight: 500 }}>{message}</p> : null}
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          style={{ height: 40, padding: "0 18px", borderRadius: 99, border: 0, background: "var(--r2-lime)", color: "var(--r2-ink)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}
        >
          Try again
        </button>
      ) : null}
    </div>
  );
}
