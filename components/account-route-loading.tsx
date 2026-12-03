"use client";
import { usePathname } from "next/navigation";
import { AccountShell } from "./account";
import { AccountCardsLoading } from "./account-loading";
export function AccountRouteLoading() {
  const path = usePathname();
  const section = path.startsWith("/account/orders")
    ? "orders"
    : path.startsWith("/account/addresses")
      ? "addresses"
      : path.startsWith("/account/cakes")
        ? "cakes"
        : path.startsWith("/account/profile")
          ? "profile"
          : "overview";
  if (/^\/account\/cakes\/[^/]+$/.test(path))
    return (
      <div className="order-detail-page cake-detail-page">
        <div className="order-detail-banner">
          <div className="order-detail-shell">
            <h1>Cake request details</h1>
          </div>
        </div>
        <div className="order-detail-shell order-detail-content">
          <AccountCardsLoading />
        </div>
      </div>
    );
  return (
    <AccountShell section={section}>
      <section className="account-panel account-list-panel" aria-busy="true">
        <AccountCardsLoading />
      </section>
    </AccountShell>
  );
}
