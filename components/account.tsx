"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, Fragment, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@retail/api-client";
import type { components } from "@retail/types";
import {
  api,
  applyPendingCart,
  errorMessage,
  useStore,
  QueryState,
  RequireCustomer,
  ShoppingAccess,
  Empty,
  money,
  image,
} from "./store";
import { StoreIcon } from "./icons";
import { AccountCardsLoading } from "./account-loading";
import { safeDestination } from "../lib/customer";
import { PageBanner } from "./page-banner";
export function Auth({ register = false }: { register?: boolean }) {
  const { config, setUser, notice } = useStore(),
    router = useRouter(),
    params = useSearchParams();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [showPassword, setShowPassword] = useState(false);
  const next = safeDestination(params.get("next"));
  if (
    !config.features.customer_accounts ||
    (register && !config.settings.registration_enabled)
  )
    return (
      <Empty
        title="Accounts unavailable"
        text="Please contact the store for assistance."
      />
    );
  return (
    <div className="storefront-page auth-page">
      <PageBanner title={register ? "Create an account" : "Sign in"} />
      <section className="auth-card">
        <p className="eyebrow">Welcome to {config.identity.display_name}</p>
        <h1>{register ? "Create your account" : "Welcome back."}</h1>
        <p>
          {register
            ? "A little closer to your favourites."
            : "Sign in to shop, track orders and manage your requests."}
        </p>
        <form
          aria-busy={busy}
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            const f = new FormData(e.currentTarget);
            const data = { email: f.get("email"), password: f.get("password") };
            try {
              if (register)
                await api.request("/auth/register", {
                  method: "POST",
                  body: JSON.stringify({
                    ...data,
                    name: f.get("name"),
                    phone: f.get("phone") || null,
                  }),
                });
              await api.request("/auth/login", {
                method: "POST",
                body: JSON.stringify(data),
              });
              const user =
                await api.request<components["ProfileResponse"]>("/me");
              setUser(user);
              if (user.role !== "customer")
                throw new Error(
                  "Please sign in with a customer account. Staff accounts are used in the dashboard.",
                );
              if (await applyPendingCart())
                notice("Your selected item was added to your cart.");
              router.replace(next);
            } catch (e) {
              setError(errorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {register && (
            <label>
              Name
              <input required name="name" maxLength={120} autoComplete="name" />
            </label>
          )}
          {register && (
            <label>
              Phone number (optional)
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                minLength={5}
                maxLength={30}
              />
            </label>
          )}
          <label>
            Email
            <input required name="email" type="email" autoComplete="email" />
          </label>
          <div className="auth-password-field">
            <label htmlFor="auth-password">Password</label>
            <div className="auth-password-control">
              <input
                id="auth-password"
                required
                name="password"
                type={showPassword ? "text" : "password"}
                minLength={register ? 12 : 1}
                maxLength={128}
                autoComplete={register ? "new-password" : "current-password"}
                aria-describedby={register ? "auth-password-help" : undefined}
              />
              <button
                className="quiet"
                type="button"
                aria-controls="auth-password"
                aria-pressed={showPassword}
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((shown) => !shown)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>
          {register && (
            <p id="auth-password-help" className="fine">
              Use 12–128 characters for your password.
            </p>
          )}
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          <button disabled={busy}>
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
          </button>
        </form>
        <p className="auth-switch">
          {register ? "Already have an account?" : "New here?"}{" "}
          <Link
            href={`${register ? "/login" : "/register"}?next=${encodeURIComponent(next)}`}
          >
            {register ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </section>
    </div>
  );
}
export function AccountNav() {
  const { config } = useStore();
  return (
    <nav className="account-nav" aria-label="Account navigation">
      <Link href="/account">Profile</Link>
      <Link href="/account/addresses">Addresses</Link>
      <Link href="/orders">Orders</Link>
      {config.features.custom_cake_booking && (
        <Link href="/account/cakes">Cake requests</Link>
      )}
    </nav>
  );
}
export function AccountShell({
  section,
  children,
}: {
  section: "overview" | "profile" | "orders" | "addresses" | "cakes";
  children: ReactNode;
}) {
  const { user, config, setUser, checking } = useStore();
  const router = useRouter();
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const logoutPending = useRef(false);
  const title = {
    overview: "My account",
    profile: "Personal details",
    orders: "My orders",
    addresses: "Saved addresses",
    cakes: "Cake requests",
  }[section];
  const shell = (
    <div className="account-dashboard">
      <div className="account-dashboard-shell">
        <nav className="account-dashboard-breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">›</span>
          {section === "overview" ? (
            <span aria-current="page">My account</span>
          ) : (
            <>
              <Link href="/account">My account</Link>
              <span aria-hidden="true">›</span>
              <span aria-current="page">{title}</span>
            </>
          )}
        </nav>
        <h1>{title}</h1>
        <div className="account-dashboard-layout">
          <aside className="account-sidebar" aria-label="Your account">
            <div className="account-identity">
              <span className="account-avatar" aria-hidden="true">
                {user?.name?.trim().charAt(0).toUpperCase() || "A"}
              </span>
              <div>
                <strong>
                  {checking ? (
                    <span className="account-loading-line" />
                  ) : (
                    user?.name
                  )}
                </strong>
                <span>
                  {checking ? (
                    <span className="account-loading-line short" />
                  ) : (
                    user?.email
                  )}
                </span>
              </div>
              <Link href="/account/profile" aria-label="Edit personal details">
                <StoreIcon name="profile" />
              </Link>
            </div>
            <nav aria-label="Account navigation">
              <Link
                href="/account"
                aria-current={section === "overview" ? "page" : undefined}
              >
                <StoreIcon name="store" />
                Overview
              </Link>
              <Link
                href="/account/orders"
                aria-current={section === "orders" ? "page" : undefined}
              >
                <StoreIcon name="basket" />
                My orders
              </Link>
              <Link
                href="/account/addresses"
                aria-current={section === "addresses" ? "page" : undefined}
              >
                <StoreIcon name="location" />
                Saved addresses
              </Link>
              <Link
                href="/account/profile"
                aria-current={section === "profile" ? "page" : undefined}
              >
                <StoreIcon name="profile" />
                Personal details
              </Link>
              {config.features.custom_cake_booking && (
                <Link
                  href="/account/cakes"
                  aria-current={section === "cakes" ? "page" : undefined}
                >
                  <StoreIcon name="cake" />
                  Cake requests
                </Link>
              )}
            </nav>
            <button
              className="account-logout"
              disabled={checking || signingOut}
              onClick={async () => {
                if (logoutPending.current) return;
                logoutPending.current = true;
                setSigningOut(true);
                setError("");
                try {
                  await api.request("/auth/logout", { method: "POST" });
                  setUser(null);
                  router.push("/shop");
                } catch (e) {
                  setError(errorMessage(e));
                } finally {
                  logoutPending.current = false;
                  setSigningOut(false);
                }
              }}
            >
              <StoreIcon name="arrow" />{" "}
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </aside>
          <div
            className={`account-dashboard-main${["orders", "addresses", "cakes"].includes(section) ? " account-list-main" : ""}`}
          >
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            {checking ? (
              <section
                className="account-panel account-list-panel"
                aria-busy="true"
              >
                <h2>{title}</h2>
                <AccountCardsLoading />
              </section>
            ) : (
              children
            )}
          </div>
        </div>
      </div>
    </div>
  );
  return <RequireCustomer loading={shell}>{shell}</RequireCustomer>;
}
export function Account({ profileOnly = false }: { profileOnly?: boolean }) {
  const { user, config, setUser, notice } = useStore();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [newAddress, setNewAddress] = useState(false);
  const profilePending = useRef(false);
  const orders = useQuery({
    queryKey: ["private", "account-overview", user?.id],
    queryFn: () =>
      api.request<components["CustomerOrderPage"]>(
        "/me/orders?page=1&page_size=50",
      ),
    enabled: !!user && user.role === "customer" && !profileOnly,
    refetchInterval: config.features.live_order_tracking ? 15000 : false,
  });
  const cakeSummary = useQuery({
    queryKey: ["private", "account-cake-summary", user?.id],
    queryFn: () =>
      api.request<components["CustomerCakeSummary"]>(
        "/me/cake-bookings/summary",
      ),
    enabled:
      !!user &&
      user.role === "customer" &&
      !profileOnly &&
      config.features.custom_cake_booking,
    refetchInterval: config.features.live_order_tracking ? 15000 : false,
  });
  const active = orders.data?.items.filter(
    (order) => !["completed", "cancelled", "rejected"].includes(order.status),
  ).length;
  const heroImage = config.features.custom_cake_booking
    ? config.cake_pricing?.hero_image_url
    : null;
  return (
    <AccountShell section={profileOnly ? "profile" : "overview"}>
      {error && !profileOnly && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {profileOnly ? (
        <section className="account-panel">
          <h2>Personal details</h2>
          <p>Keep your contact details up to date.</p>
          <p className="account-profile-email">{user?.email}</p>
          <form
            className="account-profile-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (profilePending.current) return;
              profilePending.current = true;
              setBusy(true);
              setError("");
              try {
                await api.request("/me", {
                  method: "PATCH",
                  body: JSON.stringify({
                    name: f.get("name"),
                    phone: f.get("phone") || null,
                  }),
                });
                setUser(
                  await api.request<components["ProfileResponse"]>("/me"),
                );
                notice("Profile saved.");
              } catch (e) {
                setError(errorMessage(e));
              } finally {
                profilePending.current = false;
                setBusy(false);
              }
            }}
          >
            <label>
              Name
              <input
                name="name"
                required
                maxLength={120}
                autoComplete="name"
                defaultValue={user?.name}
              />
            </label>
            <label>
              Phone number (optional)
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                minLength={5}
                maxLength={30}
                defaultValue={user?.phone ?? ""}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy}>Save profile</button>
          </form>
        </section>
      ) : (
        <>
          <div className={`account-welcome${heroImage ? " has-image" : ""}`}>
            <div>
              <h2>
                Welcome back
                {user?.name ? `, ${user.name.split(" ")[0]}` : ""}!
              </h2>
              <p>Manage your orders, addresses and account details.</p>
            </div>
            {heroImage && (
              <img src={image(heroImage)} alt="" width="360" height="180" />
            )}
          </div>
          <QueryState query={orders} loading={<AccountCardsLoading />} />
          {config.features.custom_cake_booking && (
            <QueryState
              query={cakeSummary}
              loading={
                <span className="sr-only" role="status">
                  Loading cake bookings…
                </span>
              }
            />
          )}
          {(orders.data || cakeSummary.data) && (
            <div className="account-stats" aria-label="Account overview">
              {orders.data && (
                <>
                  <Link href="/account/orders" className="account-stat">
                    <StoreIcon name="basket" width="42" height="42" />
                    <div>
                      <strong>{orders.data.total}</strong>
                      <span>Total orders</span>
                    </div>
                  </Link>
                  <Link href="/account/orders" className="account-stat">
                    <StoreIcon name="truck" width="42" height="42" />
                    <div>
                      <strong>{active}</strong>
                      <span>
                        {orders.data.total > 50
                          ? "Active in latest 50 orders"
                          : "Active orders"}
                      </span>
                    </div>
                  </Link>
                </>
              )}
              {config.features.custom_cake_booking && cakeSummary.data && (
                <>
                  <Link href="/account/cakes" className="account-stat">
                    <StoreIcon name="cake" width="42" height="42" />
                    <div>
                      <strong>{cakeSummary.data.total_bookings}</strong>
                      <span>Cake bookings</span>
                    </div>
                  </Link>
                  <Link
                    href="/account/cakes?status=quoted"
                    className="account-stat"
                  >
                    <StoreIcon name="clock" width="42" height="42" />
                    <div>
                      <strong>{cakeSummary.data.pending_quotations}</strong>
                      <span>Pending quotations</span>
                    </div>
                  </Link>
                </>
              )}
            </div>
          )}
          <section className="account-panel">
            <h2>Quick actions</h2>
            <div className="account-quick-actions">
              <Link href="/shop">
                <StoreIcon name="basket" width="36" height="36" />
                Browse products
              </Link>
              {config.features.custom_cake_booking && (
                <Link href="/cakes">
                  <StoreIcon name="cake" width="36" height="36" />
                  Customize a cake
                </Link>
              )}
              <button type="button" onClick={() => setNewAddress(true)}>
                <StoreIcon name="location" width="36" height="36" />
                Add address
              </button>
              <Link href="/account/profile">
                <StoreIcon name="profile" width="36" height="36" />
                Update profile
              </Link>
            </div>
          </section>
          <section className="account-panel">
            <div className="account-panel-heading">
              <h2>Recent orders</h2>
              <Link href="/account/orders">
                View all orders <span aria-hidden="true">→</span>
              </Link>
            </div>
            {orders.isError && !orders.data && (
              <p>
                Your recent orders could not be loaded. Use Retry above to try
                again.
              </p>
            )}
            {orders.data?.total === 0 && (
              <div className="account-no-orders">
                <StoreIcon name="basket" width="40" height="40" />
                <h3>No orders yet</h3>
                <p>Your orders will appear here after checkout.</p>
                <Link className="button" href="/shop">
                  Explore the shop
                </Link>
              </div>
            )}
            <div className="account-recent-orders">
              {orders.data?.items.slice(0, 3).map((order) => (
                <Link
                  href={`/account/orders/${order.id}`}
                  key={order.id}
                  className="account-recent-order"
                >
                  <span className="account-order-icon">
                    <StoreIcon name="basket" width="28" height="28" />
                  </span>
                  <div className="account-recent-description">
                    <strong>
                      {order.display_reference ?? order.reference}
                    </strong>
                    <span>
                      <time dateTime={order.created_at}>
                        {new Date(order.created_at).toLocaleDateString(
                          config.identity.locale,
                          {
                            timeZone: config.identity.timezone,
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          },
                        )}
                      </time>
                      <span aria-hidden="true"> · </span>
                      {money(
                        {
                          ...config,
                          identity: {
                            ...config.identity,
                            currency: order.currency,
                            currency_minor_unit_exponent:
                              order.currency_minor_unit_exponent,
                          },
                        },
                        order.total_minor,
                      )}
                    </span>
                  </div>
                  <span
                    className={`account-order-status status-${order.status}`}
                  >
                    {order.status.replaceAll("_", " ")}
                  </span>
                  <StoreIcon name="arrow" />
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
      {newAddress && <AddressDialog onClose={() => setNewAddress(false)} />}
    </AccountShell>
  );
}
export function AddressDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved?: (address: components["AddressResponse"]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="address-dialog"
      aria-label="Add a new address"
      onCancel={onClose}
    >
      <button
        type="button"
        className="quiet address-dialog-close"
        onClick={onClose}
      >
        Close
      </button>
      <AddressForm
        done={(address) => {
          onSaved?.(address);
          onClose();
        }}
      />
    </dialog>
  );
}
export function AddressForm({
  done,
}: {
  done?: (address: components["AddressResponse"]) => void;
}) {
  const cache = useQueryClient();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const pending = useRef(false);
  return (
    <form
      className="narrow"
      onSubmit={async (e) => {
        e.preventDefault();
        if (pending.current) return;
        pending.current = true;
        const form = e.currentTarget,
          f = new FormData(form);
        setBusy(true);
        setError("");
        try {
          const address = await api.request<components["AddressResponse"]>(
            "/me/addresses",
            {
              method: "POST",
              body: JSON.stringify({
                line: f.get("line"),
                city: f.get("city"),
                phone: f.get("phone"),
              }),
            },
          );
          await cache.invalidateQueries({ queryKey: ["private", "addresses"] });
          form.reset();
          done?.(address);
        } catch (e) {
          setError(errorMessage(e));
        } finally {
          pending.current = false;
          setBusy(false);
        }
      }}
    >
      <h2>Add a new address</h2>
      <label>
        Address line
        <input
          name="line"
          required
          maxLength={500}
          autoComplete="street-address"
        />
      </label>
      <label>
        City
        <input
          name="city"
          required
          maxLength={120}
          autoComplete="address-level2"
        />
      </label>
      <label>
        Phone
        <input
          name="phone"
          required
          minLength={5}
          maxLength={30}
          type="tel"
          autoComplete="tel"
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>Save address</button>
    </form>
  );
}
export function useAddresses() {
  const { user } = useStore();
  return useQuery({
    queryKey: ["private", "addresses"],
    queryFn: () =>
      api.request<components["AddressResponse"][]>("/me/addresses"),
    enabled: !!user,
  });
}
export function Addresses() {
  const q = useAddresses(),
    cache = useQueryClient();
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const pending = useRef(false);
  return (
    <AccountShell section="addresses">
      <section className="account-panel account-list-panel">
        <div className="account-panel-heading">
          <h2>Saved addresses</h2>
          <button onClick={() => setAdding(true)}>Add address</button>
        </div>
        <div
          className="account-list-scroll"
          role="region"
          aria-label="Saved addresses"
          tabIndex={0}
        >
          <QueryState query={q} loading={<AccountCardsLoading />} />
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="account-addresses">
            {q.data?.map((a) => (
              <article className="account-address-card" key={a.id}>
                <StoreIcon name="location" />
                <h3>{a.details.line}</h3>
                <p>{a.details.city}</p>
                <p>{a.details.phone}</p>
                <button
                  className="quiet"
                  disabled={deleting !== null}
                  aria-label={`Delete address: ${a.details.line}`}
                  onClick={async () => {
                    if (pending.current) return;
                    pending.current = true;
                    setDeleting(a.id);
                    setError("");
                    try {
                      await api.request(`/me/addresses/${a.id}`, {
                        method: "DELETE",
                      });
                      await cache.invalidateQueries({
                        queryKey: ["private", "addresses"],
                      });
                    } catch (e) {
                      setError(errorMessage(e));
                    } finally {
                      pending.current = false;
                      setDeleting(null);
                    }
                  }}
                >
                  {deleting === a.id ? "Deleting…" : "Delete address"}
                </button>
              </article>
            ))}
          </div>
          {!q.isError && q.data?.length === 0 && (
            <div className="account-no-orders">
              <StoreIcon name="location" width="40" height="40" />
              <h3>No saved addresses yet</h3>
              <p>Add an address to make your next checkout easier.</p>
            </div>
          )}
        </div>
      </section>
      {adding && <AddressDialog onClose={() => setAdding(false)} />}
    </AccountShell>
  );
}
export function Orders({ accountOnly = false }: { accountOnly?: boolean }) {
  const { user } = useStore();
  const history = <OrderHistory key={user?.id ?? "guest"} />;
  if (accountOnly || user)
    return <AccountShell section="orders">{history}</AccountShell>;
  return <ShoppingAccess>{history}</ShoppingAccess>;
}
function OrderHistory() {
  const { user, config, checking } = useStore();
  const [page, setPage] = useState(1);
  const guest = !user;
  const q = useQuery({
    queryKey: ["private", "orders", guest ? "guest" : user?.id, page],
    queryFn: () =>
      api.request<components["CustomerOrderPage"]>(
        `${guest ? "/guest" : "/me"}/orders?page=${page}&page_size=10`,
      ),
    enabled:
      !checking &&
      (guest
        ? config.features.guest_checkout
        : !!user && user.role === "customer"),
    retry: (count, error) =>
      !(error instanceof ApiError && [401, 403].includes(error.status)) &&
      count < 1,
    refetchInterval: config.features.live_order_tracking ? 15000 : false,
  });
  const unavailable =
    guest && q.error instanceof ApiError && q.error.status === 401;
  const data = q.data;
  return (
    <section className="account-panel account-order-history account-list-panel">
      <div className="account-panel-heading account-order-heading">
        <div>
          {user ? <h2>My orders</h2> : <h1>My orders</h1>}
          <p>
            {guest
              ? "Orders placed as a guest in this browser. Access lasts up to 30 days, unless you clear cookies."
              : "Your account orders, with the latest status and tracking details."}
          </p>
          <span role="status">
            {data
              ? `${data.total} ${data.total === 1 ? "order" : "orders"}`
              : ""}
          </span>
        </div>
        <button
          className="quiet"
          disabled={q.isFetching}
          onClick={() => void q.refetch()}
        >
          {q.isFetching ? "Updating…" : "Refresh orders"}
        </button>
      </div>
      {!user && config.features.customer_accounts && (
        <p>
          Ordered while signed in?{" "}
          <Link href="/login?next=%2Forders">
            Sign in to see your account orders
          </Link>
          .
        </p>
      )}
      <div
        className="account-list-scroll"
        role="region"
        aria-label="Orders"
        tabIndex={0}
      >
        {unavailable ? (
          <Empty
            title="No guest order history available"
            text="Guest orders can only be viewed in the browser used at checkout. If your access has expired or cookies were cleared, contact the store with your order reference."
          >
            <Link href="/shop">Continue shopping</Link>
            {config.identity.phone && (
              <a href={`tel:${config.identity.phone}`}>Call the store</a>
            )}
          </Empty>
        ) : (
          <QueryState query={q} loading={<AccountCardsLoading />} />
        )}
        {!q.isError && data?.items.length === 0 && (
          <Empty
            title={page > 1 ? "No orders on this page" : "No orders yet"}
            text={
              guest
                ? "Orders you place as a guest in this browser will appear here."
                : "Your account orders will appear here after checkout."
            }
          >
            <Link href="/shop">Explore the shop</Link>
          </Empty>
        )}
        <div className="account-history-cards">
          {data?.items.map((o) => (
            <Link
              className="account-history-order"
              key={o.id}
              href={`${guest ? "/guest" : "/account"}/orders/${o.id}`}
            >
              <span className="account-order-icon">
                <StoreIcon name="basket" />
              </span>
              <div className="account-history-description">
                <h3>Order {o.display_reference ?? o.reference}</h3>
                <p>
                  {o.fulfilment === "delivery" ? "Delivery" : "Store pickup"}
                </p>
                <p>
                  {new Date(o.created_at).toLocaleString(
                    config.identity.locale,
                    {
                      timeZone: config.identity.timezone,
                    },
                  )}
                </p>
              </div>
              <span className={`account-order-status status-${o.status}`}>
                {o.status.replaceAll("_", " ")}
              </span>
              <div className="order-list-action">
                <strong>
                  {money(
                    {
                      ...config,
                      identity: {
                        ...config.identity,
                        currency: o.currency,
                        currency_minor_unit_exponent:
                          o.currency_minor_unit_exponent,
                      },
                    },
                    o.total_minor,
                  )}
                </strong>
                <span>View receipt →</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
      {data && data.total > 10 && (
        <nav className="orders-tools" aria-label="Order history pages">
          <button
            className="quiet"
            disabled={page === 1 || q.isFetching}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          <span>
            Page {page} of {Math.max(1, Math.ceil(data.total / 10))}
          </span>
          <button
            className="quiet"
            disabled={page * 10 >= data.total || q.isFetching}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
export function OrderDetail({
  id,
  guest = false,
}: {
  id: string;
  guest?: boolean;
}) {
  const { user, config } = useStore();
  const q = useQuery({
    queryKey: ["private", "order", id, guest],
    queryFn: () =>
      api.request<components["OrderDetailResponse"]>(
        `${guest ? "/guest" : ""}/orders/${id}`,
      ),
    enabled: guest || !!user,
    refetchInterval: config.features.live_order_tracking ? 15000 : false,
  });
  const data = q.data;
  const [error, setError] = useState("");
  const o = data?.order;
  const stages = [
    "pending_confirmation",
    "confirmed",
    "preparing",
    o?.fulfilment === "delivery" ? "out_for_delivery" : "ready_for_pickup",
    "completed",
  ];
  const label = (s: string) => s.replaceAll("_", " ");
  const m = (n: number) =>
    o
      ? money(
          {
            ...config,
            identity: {
              ...config.identity,
              currency: o.currency,
              currency_minor_unit_exponent: o.currency_minor_unit_exponent,
            },
          },
          n,
        )
      : "";
  const [cancelling, setCancelling] = useState(false);
  const cancelPending = useRef(false);
  const date = (value: string) =>
    new Date(value).toLocaleString(config.identity.locale, {
      timeZone: config.identity.timezone,
    });
  const Access = guest ? Fragment : RequireCustomer;
  return (
    <Access>
      <div className="order-detail-page">
        <div className="order-detail-banner">
          <div className="order-detail-shell">
            <nav className="order-detail-breadcrumb" aria-label="Breadcrumb">
              <Link href="/">Home</Link>
              <span aria-hidden="true">→</span>
              <Link href="/orders">My orders</Link>
              <span aria-hidden="true">→</span>
              <span aria-current="page">Order details</span>
            </nav>
            <h1>
              {o
                ? `Order ${o.display_reference ?? o.reference}`
                : "Order details"}
            </h1>
            {o && (
              <div className="order-detail-meta">
                <time dateTime={o.created_at}>{date(o.created_at)}</time>
                <span className="order-detail-badge">{label(o.status)}</span>
              </div>
            )}
          </div>
        </div>
        <div className="order-detail-shell order-detail-content">
          {!guest && <AccountNav />}
          <QueryState query={q} />
          {data && o && (
            <>
              {guest && (
                <p className="order-detail-guest-note">
                  Find this order again in <Link href="/orders">My orders</Link>{" "}
                  in this browser. Access expires within 30 days, or sooner if
                  you clear cookies. For help,{" "}
                  {config.identity.phone
                    ? `call ${config.identity.phone}`
                    : "contact the store"}{" "}
                  with your order reference.
                </p>
              )}
              <section
                className="order-detail-card order-detail-progress"
                aria-label="Order progress"
              >
                <div className="order-detail-card-heading">
                  <h2>Order progress</h2>
                  {config.features.live_order_tracking && (
                    <span>Updates every 15 seconds</span>
                  )}
                </div>
                {o.status === "pending_confirmation" && (
                  <p>
                    Your request is received. The store will confirm
                    availability before preparation.
                  </p>
                )}
                {["rejected", "cancelled"].includes(o.status) ? (
                  <p role="status">
                    This order was {o.status}. Please contact the store for
                    assistance.
                    {config.identity.phone && (
                      <>
                        {" "}
                        <a href={`tel:${config.identity.phone}`}>
                          Call the store
                        </a>
                      </>
                    )}
                  </p>
                ) : (
                  <ol className="order-detail-stages" aria-label="Order stages">
                    {stages.map((stage, i) => (
                      <li
                        key={stage}
                        className={
                          stages.indexOf(o.status) >= i ? "complete" : ""
                        }
                        aria-current={stage === o.status ? "step" : undefined}
                      >
                        <span aria-hidden="true">
                          {stages.indexOf(o.status) > i ? "✓" : i + 1}
                        </span>
                        {label(stage)}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
              <div className="order-detail-layout">
                <div className="order-detail-column">
                  <section
                    className="order-detail-card"
                    aria-label="Ordered items"
                  >
                    <h2>Ordered items</h2>
                    <ul className="order-detail-items">
                      {data.items.map((item) => (
                        <li key={item.id}>
                          <span className="order-detail-item-icon">
                            <StoreIcon name="basket" width="26" height="26" />
                          </span>
                          <div>
                            <p>{item.description}</p>
                            <small>
                              Quantity {item.quantity} ·{" "}
                              {m(item.unit_price_minor)} each
                            </small>
                          </div>
                          <strong>
                            {m(item.unit_price_minor * item.quantity)}
                          </strong>
                        </li>
                      ))}
                    </ul>
                  </section>
                  <section
                    className="order-detail-card"
                    aria-label="Status history"
                  >
                    <h2>Status history</h2>
                    <ol className="order-detail-history">
                      {data.history.map((entry) => (
                        <li key={entry.id}>
                          <span>{label(entry.status)}</span>
                          <time dateTime={entry.created_at}>
                            {date(entry.created_at)}
                          </time>
                        </li>
                      ))}
                    </ol>
                  </section>
                </div>
                <aside
                  className="order-detail-column"
                  aria-label="Order information"
                >
                  <section className="order-detail-card">
                    <h2>Order total</h2>
                    <dl className="order-detail-totals">
                      <div>
                        <dt>Subtotal</dt>
                        <dd>{m(o.subtotal_minor)}</dd>
                      </div>
                      <div>
                        <dt>Delivery</dt>
                        <dd>{m(o.delivery_minor)}</dd>
                      </div>
                      <div className="order-detail-total">
                        <dt>Total</dt>
                        <dd>{m(o.total_minor)}</dd>
                      </div>
                    </dl>
                  </section>
                  <section className="order-detail-card">
                    <h2>
                      {o.fulfilment === "delivery"
                        ? "Delivery details"
                        : "Store pickup"}
                    </h2>
                    <div className="order-detail-address">
                      {o.fulfilment === "delivery" ? (
                        Object.entries(o.address)
                          .filter(([, value]) => value)
                          .map(([key, value]) => <p key={key}>{value}</p>)
                      ) : (
                        <p>{config.identity.address}</p>
                      )}
                    </div>
                  </section>
                  <section className="order-detail-card">
                    <h2>Payment</h2>
                    {data.payment ? (
                      <dl className="order-detail-totals">
                        <div>
                          <dt>Method</dt>
                          <dd className="order-detail-label">
                            {label(data.payment.method)}
                          </dd>
                        </div>
                        <div>
                          <dt>Status</dt>
                          <dd className="order-detail-label">
                            {label(data.payment.status)}
                          </dd>
                        </div>
                      </dl>
                    ) : (
                      <p>Payment information pending</p>
                    )}
                    {data.payment?.method === "simulated_advance" && (
                      <p>
                        This is a simulated payment. No money is collected here.
                      </p>
                    )}
                  </section>
                </aside>
              </div>
              <div className="order-detail-actions">
                <Link href="/orders">Back to My orders</Link>
                {!guest && o.status === "pending_confirmation" && (
                  <button
                    className="quiet"
                    disabled={cancelling}
                    onClick={async () => {
                      if (cancelPending.current) return;
                      cancelPending.current = true;
                      setCancelling(true);
                      setError("");
                      try {
                        await api.request(`/orders/${id}/status`, {
                          method: "PATCH",
                          body: JSON.stringify({ status: "cancelled" }),
                        });
                        await q.refetch();
                      } catch (e) {
                        setError(errorMessage(e));
                      } finally {
                        cancelPending.current = false;
                        setCancelling(false);
                      }
                    }}
                  >
                    {cancelling ? "Cancelling…" : "Cancel order"}
                  </button>
                )}
              </div>
              {error && (
                <p role="alert" className="order-detail-error">
                  {error}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </Access>
  );
}
