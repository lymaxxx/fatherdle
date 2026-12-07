import React from "react";

export interface EmptyStateProps {
  title: string;
  body?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

/** Nothing here yet: dashed outline, Anton title, one sentence, optional action. */
export function EmptyState({ title, body, action, icon, className }: EmptyStateProps) {
  return (
    <div
      className={className}
      style={{
        border: "1.5px dashed var(--r2-line)",
        borderRadius: 20,
        padding: "32px 24px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 10,
        textAlign: "center",
        color: "var(--r2-text)",
      }}
    >
      {icon}
      <h3 className="r2-display" style={{ margin: 0, fontSize: "var(--r2-fs-h2)", lineHeight: 1, textTransform: "uppercase" }}>
        {title}
      </h3>
      {body ? <p style={{ margin: 0, maxWidth: 420, color: "var(--r2-muted)", fontSize: "var(--r2-fs-body)", fontWeight: 500 }}>{body}</p> : null}
      {action}
    </div>
  );
}
