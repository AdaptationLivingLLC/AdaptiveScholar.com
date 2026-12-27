import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { getAppConfig } from "@/lib/config";
import { Brand } from "@/components/Logo";
import { StudyWorkspace } from "@/components/StudyWorkspace";
import { EmbedAutoHeight } from "@/components/EmbedAutoHeight";

export const metadata: Metadata = { title: "Study — embedded" };

export default async function EmbedStudyPage() {
  const user = await getCurrentUser();
  const config = await getAppConfig();
  return (
    <main className="embed-shell stack">
      <EmbedAutoHeight />
      <div className="row" style={{ justifyContent: "space-between" }}>
        <Brand
          subtitle={false}
          productName={config.branding.productName}
          platformName={config.branding.platformName}
          companyName={config.branding.companyName}
        />
        <span className="tiny muted">
          by {config.branding.platformName} — an {config.branding.companyName} company
        </span>
      </div>
      {!user ? (
        <div className="alert alert-warn">
          Sign in to Adaptive Scholar in this browser to use the embedded study workspace, or open the{" "}
          <a href="/study" target="_blank" rel="noopener noreferrer">
            full study workspace
          </a>
          .
        </div>
      ) : null}
      {config.features.webWorkspaceEnabled ? (
        <StudyWorkspace
          signedIn={Boolean(user)}
          defaultMode={user?.settings.defaultMode ?? "study"}
          compact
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
        <div className="card">The study workspace is currently disabled by the administrator.</div>
      )}
    </main>
  );
}
