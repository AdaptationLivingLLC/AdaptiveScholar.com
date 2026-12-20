import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { HistoryList } from "@/components/HistoryList";

export const metadata: Metadata = { title: "History" };

export default async function HistoryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <>
      <SiteHeader />
      <main className="container page-section stack">
        <div>
          <h1 style={{ fontSize: "1.8rem", marginBottom: 4 }}>Your history</h1>
          <p className="muted" style={{ marginBottom: 0 }}>
            Search, favorite, or delete your saved solutions.
          </p>
        </div>
        <HistoryList />
      </main>
      <SiteFooter />
    </>
  );
}
