import React from "react";
import Link from "next/link";
import { cx } from "./cx";

export interface PillProps {
  children: React.ReactNode;
  /** Filled (active) pill. */
  active?: boolean;
  /** Background of the active pill; defaults to surface2 (tabs) — pass var(--r2-lime) for selectors. */
  activeColor?: string;
  activeTextColor?: string;
  icon?: React.ReactNode;
  href?: string;
  onClick?: () => void;
  height?: number;
  ariaCurrent?: boolean;
  className?: string;
  style?: React.CSSProperties;
  title?: string;
}

/** Text pill: transparent when idle (muted 500), filled when active (text 700). Used for header tabs. */
export const Pill = React.forwardRef<HTMLElement, PillProps>(function Pill(
  { children, active, activeColor = "var(--r2-surface2)", activeTextColor = "var(--r2-text)", icon, href, onClick, height = 36, ariaCurrent, className, style, title },
  ref
) {
  const css: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    height,
    padding: "0 14px",
    borderRadius: 99,
    background: active ? activeColor : "transparent",
    color: active ? activeTextColor : "var(--r2-muted)",
    fontFamily: "var(--r2-font-body)",
    fontSize: 15,
    fontWeight: active ? 700 : 500,
    whiteSpace: "nowrap",
    border: 0,
    cursor: "pointer",
    transition: "background var(--r2-t-base) var(--r2-ease-out), color var(--r2-t-base) var(--r2-ease-out)",
    ...style,
  };
  if (href)
    return (
      <Link ref={ref as React.Ref<HTMLAnchorElement>} href={href} className={cx("r2-hit", className)} style={css} aria-current={ariaCurrent ?? active ? "page" : undefined} title={title}>
        {icon}
        {children}
      </Link>
    );
  return (
    <button ref={ref as React.Ref<HTMLButtonElement>} type="button" onClick={onClick} className={cx("r2-hit", className)} style={css} aria-pressed={active} title={title}>
      {icon}
      {children}
    </button>
  );
});
