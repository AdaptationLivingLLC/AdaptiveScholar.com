import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAppConfig } from "@/lib/config";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { StudyWorkspace } from "@/components/StudyWorkspace";

export const metadata: Metadata = { title: "Study workspace" };

export default async function StudyPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const config = getAppConfig();
  return (
    <>
      <SiteHeader />
      <main className="container page-section stack">
        <div>
          <h1 style={{ fontSize: "1.8rem", marginBottom: 4 }}>Study workspace</h1>
          <p className="muted" style={{ marginBottom: 0 }}>
            Ask any question — {config.branding.productName} solves it and an independent fact-checker verifies it before
            delivery.
          </p>
        </div>
        {config.features.webWorkspaceEnabled ? (
          <StudyWorkspace
            signedIn
            defaultMode={user.settings.defaultMode ?? "study"}
            display={{
              showSources: config.intelligence.showSources,
              showConfidence: config.intelligence.showConfidence,
              showModelNames: config.intelligence.showModelNames,
            }}
            features={{
              studyModeEnabled: config.features.studyModeEnabled,
              quickModeEnabled: config.features.quickModeEnabled,
              practiceModeEnabled: config.features.practiceModeEnabled,
              imagesEnabled: config.features.imagesEnabled,
              followUpsEnabled: config.features.followUpsEnabled,
            }}
          />
        ) : (
          <div className="card">The web study workspace is currently disabled by the administrator.</div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
