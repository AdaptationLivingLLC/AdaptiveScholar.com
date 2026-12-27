import type { Metadata } from "next";
import "./globals.css";
import { PRODUCT_LOCKUP, TAGLINE } from "@adaptive-scholar/shared";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: `${PRODUCT_LOCKUP}`,
    template: `%s · ${PRODUCT_LOCKUP}`,
  },
  description: `${TAGLINE} Adaptive Scholar is an AI study companion with worked examples, practice hints and optional answer checks.`,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
