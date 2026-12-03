import type { ReactNode } from "react";
import { configuration, metadata } from "../lib/server";
import { shopNavigation } from "../lib/shop-navigation";
import { Store } from "../components/store";
import "./globals.css";
export const dynamic = "force-dynamic";
export const generateMetadata = () => metadata();
export default async function Layout({ children }: { children: ReactNode }) {
  let config;
  try {
    config = await configuration();
  } catch {
    return (
      <html lang="en">
        <body>
          <main className="empty">
            <h1>Our store is temporarily unavailable</h1>
            <p>Please try again shortly.</p>
            <a href="/">Retry</a>
          </main>
        </body>
      </html>
    );
  }
  const navigation = await shopNavigation();
  return (
    <html lang={config.identity.locale}>
      <body>
        <Store initial={config} navigation={navigation}>
          {children}
        </Store>
      </body>
    </html>
  );
}
