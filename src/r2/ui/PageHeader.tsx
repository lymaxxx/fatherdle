import React from "react";

export interface PageHeaderProps {
  /** Page title: Anton, 96 desktop / 44 phone, line-height .9. Uppercased. */
  title: string;
  /** Subline: Spline 500, 24 / 15, muted, 8px under the title. */
  subline?: React.ReactNode;
  /** Right slot (period selector, week arrows ...). */
  right?: React.ReactNode;
  /** Share button: sits next to the title, vertically centred on the Anton title line (not the subline). */
  action?: React.ReactNode;
  className?: string;
}

export function PageHeader({ title, subline, right, action, className }: PageHeaderProps) {
  return (
    <div className={className} style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 24, flexWrap: "wrap" }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <h1
            className="r2-display"
            style={{ margin: 0, fontSize: "var(--r2-fs-page-title)", lineHeight: 0.9, textTransform: "uppercase", color: "var(--r2-text)" }}
          >
            {title}
          </h1>
          {action}
        </div>
        {subline ? (
          <p style={{ margin: "var(--r2-title-gap) 0 0", fontSize: "var(--r2-fs-page-sub)", fontWeight: 500, color: "var(--r2-muted)", lineHeight: 1.2 }}>{subline}</p>
        ) : null}
      </div>
      {right ? <div style={{ flex: "none", paddingBottom: 4 }}>{right}</div> : null}
    </div>
  );
}
