import Link from "next/link";
import { getAppConfig } from "@/lib/config";

export async function SiteFooter() {
  const { branding } = await getAppConfig();
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer-links">
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Service</Link>
          <Link href="/academic-integrity">Academic Integrity</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/extension">Chrome Extension</Link>
        </div>
        <div>
          © {year} {branding.companyName}. {branding.productName} is a product of {branding.platformName}, an{" "}
          {branding.companyName} company.
        </div>
        <div className="tiny" style={{ marginTop: 6 }}>
          {branding.footerNote}
        </div>
        <div className="tiny" style={{ marginTop: 4 }}>
          Support: <a href={`mailto:${branding.supportEmail}`}>{branding.supportEmail}</a>
        </div>
      </div>
    </footer>
  );
}
