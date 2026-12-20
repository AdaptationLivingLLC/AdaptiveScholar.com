import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ExtensionConnect } from "@/components/ExtensionConnect";

export const metadata: Metadata = { title: "Chrome extension" };

export default async function ExtensionPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const extensionId = process.env.NEXT_PUBLIC_EXTENSION_ID || undefined;
  return (
    <>
      <SiteHeader />
      <main className="container-narrow page-section stack">
        <div>
          <h1 style={{ fontSize: "1.8rem", marginBottom: 4 }}>Chrome extension</h1>
          <p className="muted" style={{ marginBottom: 0 }}>
            Bring Adaptive Scholar into Canvas, Blackboard, Moodle, Brightspace, Schoology, and more.
          </p>
        </div>
        <ExtensionConnect extensionId={extensionId} appUrl={appUrl} />
      </main>
      <SiteFooter />
    </>
  );
}
