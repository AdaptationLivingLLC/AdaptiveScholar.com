import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SettingsForm } from "@/components/SettingsForm";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <>
      <SiteHeader />
      <main className="container-narrow page-section stack">
        <div>
          <h1 style={{ fontSize: "1.8rem", marginBottom: 4 }}>Settings</h1>
          <p className="muted" style={{ marginBottom: 0 }}>
            Manage your profile, study preferences, privacy, and account.
          </p>
        </div>
        <SettingsForm
          initial={{
            name: user.name,
            email: user.email,
            settings: user.settings,
            historyRetentionDays: user.historyRetentionDays,
          }}
        />
      </main>
      <SiteFooter />
    </>
  );
}
