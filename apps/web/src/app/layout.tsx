import type { Metadata } from "next";
import "./globals.css";
import { PRODUCT_LOCKUP, TAGLINE } from "@adaptive-scholar/shared";

export const metadata: Metadata = {
  title: {
    default: `${PRODUCT_LOCKUP}`,
    template: `%s · ${PRODUCT_LOCKUP}`,
  },
  description: `${TAGLINE} Adaptive Scholar is an AI study companion with a live fact-checking agent that verifies answers before they reach you.`,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
