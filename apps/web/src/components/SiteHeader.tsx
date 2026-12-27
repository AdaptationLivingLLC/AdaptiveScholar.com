import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getAppConfig } from "@/lib/config";
import { Brand } from "./Logo";
import { LogoutButton } from "./LogoutButton";

export async function SiteHeader() {
  const user = await getCurrentUser();
  const { branding } = await getAppConfig();
  const announcement = branding.announcement;
  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <Link href="/" aria-label={`${branding.productName} home`} style={{ textDecoration: "none" }}>
          <Brand
            productName={branding.productName}
            platformName={branding.platformName}
            companyName={branding.companyName}
          />
        </Link>
        <nav className="nav-links" aria-label="Main navigation">
          {user ? (
            <>
              <Link href="/dashboard">Dashboard</Link>
              <Link href="/study">Study</Link>
              <Link href="/history">History</Link>
              <Link href="/extension">Extension</Link>
              <Link href="/settings">Settings</Link>
              {user.role === "admin" ? <Link href="/admin">Admin</Link> : null}
              <LogoutButton />
            </>
          ) : (
            <>
              <Link href="/#how">How it works</Link>
              <Link href="/#platforms">Platforms</Link>
              <Link href="/#faq">FAQ</Link>
              <Link href="/login">Sign in</Link>
              <Link href="/signup" className="btn btn-primary btn-sm">
                Get started free
              </Link>
            </>
          )}
        </nav>
      </div>
      {announcement.enabled && announcement.message ? (
        <div className="announcement-bar">
          <div className="container row" style={{ justifyContent: "center" }}>
            <span>{announcement.message}</span>
            {announcement.linkLabel && announcement.linkUrl ? (
              <a href={announcement.linkUrl} target="_blank" rel="noopener noreferrer">
                {announcement.linkLabel} →
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </header>
  );
}
