import type { Metadata } from "next";

// The previous (v1) app, kept as a fallback. Not indexed.
export const metadata: Metadata = {
  title: "Fatherdle (old)",
  robots: { index: false, follow: false },
};

export default function OldLayout({ children }: { children: React.ReactNode }) {
  return children;
}
