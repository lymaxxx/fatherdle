"use client";

import React from "react";
import { Share2 } from "lucide-react";
import "./share.css";

/** The one share button everywhere (handover 12). Phone: 44px round, no label. Desktop: 40px pill labelled "Share card". */
export function ShareCardButton({ onClick, style, testId = "r2-share-button" }: { onClick: () => void; style?: React.CSSProperties; testId?: string }) {
  return (
    <button type="button" className="r2-share-btn" onClick={onClick} aria-label="Share card" data-testid={testId} style={style}>
      <Share2 size={18} aria-hidden />
      <span>Share card</span>
    </button>
  );
}
