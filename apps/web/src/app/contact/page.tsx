import type { Metadata } from "next";
import { getAppConfig } from "@/lib/config";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage() {
  const { branding } = await getAppConfig();
  return (
    <>
      <SiteHeader />
      <main className="container-narrow page-section stack">
        <h1>Contact</h1>
        <div className="card stack">
          <p>
            <strong>
              {branding.productName} by {branding.platformName} — an {branding.companyName} company
            </strong>
          </p>
          <p className="muted">
            For support, feedback, privacy requests, or partnership questions, email {branding.companyName} at{" "}
            <a href={`mailto:${branding.supportEmail}`}>{branding.supportEmail}</a>.
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
