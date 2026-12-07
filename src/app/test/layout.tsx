import type { Metadata, Viewport } from "next";
import "@/r2/tokens.css";
import "@/r2/motion.css";
import { ThemeRoot } from "@/r2/hooks/useTheme";
import { R2RoomShell } from "@/r2/ui/R2RoomShell";
import { R2Frame } from "@/r2/ui/R2Frame";

export const metadata: Metadata = {
  title: "Puzzleague",
  description: "Daily games. One table.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

/** Puzzleague v2 (/test): same rooms and APIs as /, fully separate UI. Theme is applied before first paint. */
export default function TestLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeRoot>
      <R2RoomShell>
        <R2Frame>{children}</R2Frame>
      </R2RoomShell>
    </ThemeRoot>
  );
}
