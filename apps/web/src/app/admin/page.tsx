import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAppConfig, getAppConfigUpdatedAt } from "@/lib/config";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { AdminPanel } from "@/components/AdminPanel";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (user.role !== "admin") {
    return (
      <>
        <SiteHeader />
        <main className="container-narrow page-section stack">
          <div className="card stack">
            <h1>Admin access required</h1>
            <p className="muted">
              This account does not have administrator access. Sign in with an admin account, or ask an admin to promote
              this account from Admin → Users &amp; plans.
            </p>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  const config = await getAppConfig();
  const updatedAt = await getAppConfigUpdatedAt();

  return (
    <>
      <SiteHeader />
      <main className="container page-section">
        <div className="between" style={{ marginBottom: 18 }}>
          <div>
            <h1 style={{ fontSize: "1.9rem", marginBottom: 4 }}>Admin</h1>
            <p className="muted" style={{ marginBottom: 0 }}>
              Control every setting of {config.branding.productName}: branding, pricing &amp; paywall, AI intelligence,
              features, limits, and users.
            </p>
          </div>
        </div>
        <AdminPanel initialConfig={config} initialUpdatedAt={updatedAt} currentUserEmail={user.email} />
      </main>
      <SiteFooter />
    </>
  );
}
