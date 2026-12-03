"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ApiError,
  createApiClient,
  subscribeRealtime,
} from "@retail/api-client";
import { cssTokens } from "@retail/theme";
import { formatMoney, assetUrl } from "@retail/utils";
import type { BusinessConfig, components, Product } from "@retail/types";
import { HeaderActions } from "./header-actions";
import { ShopMenu } from "./shop-menu";
import type { ShopNavigationData } from "../lib/shop-navigation-types";
import { StoreIcon } from "./icons";
import { defaultApiBase } from "@retail/business-config";
const base = "/api/v1";
let refresh: Promise<void> | undefined;
export const api = createApiClient({
  channel: "website",
  baseUrl: base,
  refreshSession: () => {
    refresh ??= api
      .request<void>("/auth/refresh", {
        method: "POST",
        body: JSON.stringify({ platform: "browser" }),
      })
      .catch((e) => {
        if (
          e instanceof ApiError &&
          e.status === 401 &&
          typeof window !== "undefined"
        )
          window.dispatchEvent(new Event("retail-session-expired"));
        throw e;
      })
      .finally(() => {
        refresh = undefined;
      });
    return refresh;
  },
});
let guestSession: Promise<unknown> | undefined;
export async function guestRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  // Serialize initialization so parallel cart queries never create competing cookies.
  guestSession ??= api
    .request("/guest/session", { method: "POST" })
    .finally(() => {
      guestSession = undefined;
    });
  await guestSession;
  return api.request<T>(`/guest${path}`, init);
}
export function ShoppingAccess({ children }: { children: ReactNode }) {
  const { checking, user, config } = useStore();
  if (checking) return <p role="status">Loading…</p>;
  if (!user && config.features.guest_checkout) return <>{children}</>;
  return <RequireCustomer>{children}</RequireCustomer>;
}
type PendingCart = {
  product_id: string;
  variant_id: string | null;
  quantity: number;
};
let pendingCart: PendingCart | null = null;
export function rememberCart(intent: PendingCart) {
  pendingCart = intent;
}
export async function applyPendingCart() {
  if (!pendingCart) return false;
  const intent = pendingCart;
  const lines = await api.request<components["CartItemResponse"][]>("/cart");
  const old = lines.find(
    (l) =>
      l.product_id === intent.product_id && l.variant_id === intent.variant_id,
  );
  await api.request("/cart", {
    method: "PUT",
    body: JSON.stringify({
      ...intent,
      quantity: intent.quantity + (old?.quantity ?? 0),
    }),
  });
  pendingCart = null;
  return true;
}
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const detail = e.detail as { error?: { message?: string } } | null;
    return (
      detail?.error?.message ||
      (e.status === 401
        ? "Your session has expired. Please sign in again."
        : `This request could not be completed (${e.status}). Please review and retry.`)
    );
  }
  return e instanceof Error
    ? e.message
    : "Connection interrupted. Please try again.";
}
type Profile = components["ProfileResponse"];
const StoreContext = createContext<{
  config: BusinessConfig;
  user: Profile | null;
  checking: boolean;
  setUser: (v: Profile | null) => void;
  notice: (v: string) => void;
} | null>(null);
export function useStore() {
  return useContext(StoreContext)!;
}
export function money(c: BusinessConfig, n: number) {
  return formatMoney(
    n,
    c.identity.currency,
    c.identity.locale,
    c.identity.currency_minor_unit_exponent,
  );
}
export function image(path: string | null | undefined) {
  return assetUrl(path ?? null, base);
}
export function Store({
  initial,
  navigation = { groups: [] },
  children,
}: {
  initial: BusinessConfig;
  navigation?: ShopNavigationData;
  children: ReactNode;
}) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            refetchOnWindowFocus: true,
            refetchOnReconnect: true,
            staleTime: 0,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <StoreInner initial={initial} navigation={navigation}>
        {children}
      </StoreInner>
    </QueryClientProvider>
  );
}
function StoreInner({
  initial,
  navigation,
  children,
}: {
  initial: BusinessConfig;
  navigation: ShopNavigationData;
  children: ReactNode;
}) {
  const cache = useQueryClient(),
    router = useRouter(),
    path = usePathname();
  // These pages already refresh their authoritative data through React Query.
  const clientManagedPage = [
    "/account",
    "/guest",
    "/cart",
    "/checkout",
    "/orders",
  ].some((prefix) => path === prefix || path.startsWith(prefix + "/"));
  const config = useQuery({
    queryKey: ["config"],
    queryFn: api.config,
    initialData: initial,
    refetchInterval: 30000,
  }).data;
  const [user, setUserState] = useState<Profile | null>(null),
    [checking, setChecking] = useState(true),
    [status, notice] = useState("");
  const setUser = (value: Profile | null) => {
    // Dashboard and storefront share API cookies; staff are guests here.
    const customer = value?.role === "customer" ? value : null;
    setUserState(customer);
    if (!customer)
      cache.removeQueries({
        predicate: (q) =>
          q.queryKey[0] !== "config" && q.queryKey[0] !== "public",
      });
  };
  useEffect(() => {
    let active = true;
    api
      .request<Profile>("/me")
      .then((v) => {
        if (active) setUserState(v.role === "customer" ? v : null);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(
    () =>
      cache.getQueryCache().subscribe((event) => {
        if (
          event.type === "updated" &&
          event.query.state.error instanceof ApiError &&
          event.query.state.error.status === 401 &&
          // Browser-scoped history can expire independently of account login.
          !(
            event.query.queryKey[1] === "orders" &&
            event.query.queryKey[2] === "guest"
          )
        ) {
          setUserState(null);
          cache.removeQueries({
            predicate: (q) => q.queryKey[0] === "private",
          });
        }
      }),
    [cache],
  );
  useEffect(() => {
    if (!config.features.customer_accounts && user) {
      setUserState(null);
      cache.removeQueries({ predicate: (q) => q.queryKey[0] === "private" });
    }
  }, [config.features.customer_accounts, user?.id, cache]);
  useEffect(() => {
    if (!user || !config.features.live_order_tracking) return;
    return subscribeRealtime({
      client: api,
      baseUrl: base,
      realtimeBaseUrl:
        process.env.NEXT_PUBLIC_REALTIME_URL ??
        process.env.NEXT_PUBLIC_API_URL ??
        defaultApiBase,
      onEvent: () => {
        api.invalidateConfig();
        void cache.invalidateQueries();
        if (!clientManagedPage) router.refresh();
      },
      onReconnect: () => {
        void cache.invalidateQueries();
        if (!clientManagedPage) router.refresh();
      },
      onFallback: () => {},
      onUnauthorized: () => setUser(null),
    });
  }, [
    user?.id,
    config.features.live_order_tracking,
    cache,
    router,
    clientManagedPage,
  ]);
  useEffect(() => {
    const expired = () => {
      setUserState(null);
      cache.removeQueries({ predicate: (q) => q.queryKey[0] === "private" });
      if (user) notice("Your session has expired. Please sign in again.");
    };
    window.addEventListener("retail-session-expired", expired);
    return () => window.removeEventListener("retail-session-expired", expired);
  }, [cache, user]);
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => notice(""), 8000);
    return () => clearTimeout(timer);
  }, [status]);
  const cart = useQuery({
    queryKey: ["private", "cart", user?.id ?? "guest"],
    queryFn: () =>
      user
        ? api.request<components["CartItemResponse"][]>("/cart")
        : guestRequest<components["CartItemResponse"][]>("/cart"),
    enabled:
      !checking &&
      (!!user
        ? config.features.customer_accounts
        : config.features.guest_checkout),
  });
  useEffect(() => {
    if (clientManagedPage) return;
    const tick = setInterval(() => router.refresh(), 30000);
    const focus = () => router.refresh();
    window.addEventListener("focus", focus);
    window.addEventListener("online", focus);
    return () => {
      clearInterval(tick);
      window.removeEventListener("focus", focus);
      window.removeEventListener("online", focus);
    };
  }, [router, clientManagedPage]);
  const [drawer, setDrawer] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    opener = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setDrawer(false);
    dialog.current?.close();
  }, [path]);
  function close() {
    dialog.current?.close();
    setDrawer(false);
    opener.current?.focus();
  }
  const nav = (shopLink: ReactNode) => (
    <>
      <Link href="/" aria-current={path === "/" ? "page" : undefined}>
        Home
      </Link>
      {shopLink}
      {config.features.custom_cake_booking && (
        <Link href="/cakes">Custom cakes</Link>
      )}
      <Link href="/about">Our story</Link>
    </>
  );
  const cakeVisual = config.content.sections.find(
    (section) => section.kind === "cake" && section.visible,
  )?.visual;
  const promotions = [
    ...(config.features.custom_cake_booking
      ? [
          {
            title: "Custom cakes",
            description: "Design your perfect cake",
            href: "/cakes",
            action: "Book now",
            image: image(cakeVisual?.image_url || cakeVisual?.poster_url),
          },
        ]
      : []),
    {
      title:
        config.content.sections.find(
          (section) => section.kind === "featured" && section.visible,
        )?.title || "Customer favourites",
      description: "Explore our featured products",
      href: "/shop?featured=true",
      action: "Shop now",
      image: image(navigation.featuredImage),
    },
  ];
  return (
    <StoreContext.Provider value={{ config, user, checking, setUser, notice }}>
      <div className="store" style={cssTokens(config.theme) as CSSProperties}>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <div className="store-service-strip">
          {config.features.home_delivery &&
            config.settings.delivery_available && (
              <span>
                <StoreIcon name="truck" width="14" height="14" /> Home delivery
                in selected areas
              </span>
            )}
          {config.features.store_pickup && config.settings.pickup_available && (
            <span>
              <StoreIcon name="store" width="14" height="14" /> Order online &
              collect in store
            </span>
          )}
          {config.settings.demonstration && (
            <span className="demo-label">
              Demo store · Orders require confirmation
            </span>
          )}
        </div>
        <div className="site-header">
          <header className="header">
            <button
              className="menu-toggle quiet"
              ref={opener}
              aria-expanded={drawer}
              aria-label="Open menu"
              onClick={() => {
                setDrawer(true);
                dialog.current?.showModal();
              }}
            >
              ☰
            </button>
            <Link className="brand" href="/">
              {config.identity.logo_url && (
                <img
                  src={image(config.identity.logo_url)}
                  width="64"
                  height="64"
                  alt=""
                />
              )}
              <span>
                <strong>{config.identity.display_name}</strong>
                <small>{config.identity.business_type}</small>
              </span>
            </Link>
            <nav className="desktop-nav" aria-label="Main navigation">
              {nav(<ShopMenu data={navigation} promotions={promotions} />)}
            </nav>
            <form className="header-search" action="/shop">
              <label className="sr-only" htmlFor="store-search">
                Search products
              </label>
              <input
                id="store-search"
                name="q"
                placeholder="Search cakes, bakery, groceries…"
              />
              <button className="quiet" aria-label="Search products">
                <StoreIcon name="search" />
              </button>
            </form>
            <HeaderActions
              signedIn={!!user}
              checking={checking}
              customerAccounts={config.features.customer_accounts}
              guestCheckout={config.features.guest_checkout}
              cartQuantity={
                cart.data
                  ? cart.data.reduce((total, line) => total + line.quantity, 0)
                  : null
              }
              cartLoading={checking || cart.isPending}
            />
          </header>
        </div>
        <dialog
          ref={dialog}
          onCancel={close}
          onClick={(e) => {
            if (e.target === dialog.current) close();
          }}
          className="drawer"
        >
          <button className="quiet" onClick={close}>
            Close menu
          </button>
          <nav aria-label="Mobile navigation">
            {nav(<ShopMenu data={navigation} promotions={promotions} mobile />)}
          </nav>
        </dialog>
        <div className="announcement" role="status" aria-live="polite">
          {status}
        </div>
        <main id="main">{children}</main>
        <footer>
          <div>
            <Link className="footer-brand" href="/">
              {config.identity.logo_url && (
                <img
                  src={image(config.identity.logo_url)}
                  alt=""
                  width="58"
                  height="58"
                />
              )}
              <span>
                {config.identity.display_name}
                <small>{config.identity.business_type}</small>
              </span>
            </Link>
            <p>{config.identity.description}</p>
          </div>
          <div>
            <h3>Explore</h3>
            {nav(<Link href="/shop">Shop</Link>)}
            {(config.features.customer_accounts ||
              config.features.guest_checkout) && (
              <Link href="/orders">My orders</Link>
            )}
            {config.features.custom_cake_booking &&
              config.features.customer_accounts && (
                <Link href="/account/cakes">Cake requests</Link>
              )}
          </div>
          <div id="store-contact">
            <h3>Find us</h3>
            <p>{config.identity.address}</p>
            {config.identity.phone && (
              <a href={`tel:${config.identity.phone}`}>
                {config.identity.phone}
              </a>
            )}
            {config.identity.email && (
              <a href={`mailto:${config.identity.email}`}>
                {config.identity.email}
              </a>
            )}
            {config.identity.whatsapp_url && (
              <a href={config.identity.whatsapp_url}>WhatsApp</a>
            )}
            {Object.entries(config.identity.social_links).map(([k, v]) => (
              <a key={k} href={v}>
                {k}
              </a>
            ))}
          </div>
          <div>
            <h3>Opening hours</h3>
            <p>{config.identity.timezone}</p>
            {Object.entries(config.settings.opening_hours).map(
              ([day, times]) => (
                <p key={day}>
                  {day.toUpperCase()} ·{" "}
                  {times.length ? times.join(" – ") : "Closed"}
                </p>
              ),
            )}
            {!Object.keys(config.settings.opening_hours).length && (
              <p>Contact the store for current hours.</p>
            )}
          </div>
          <small>
            © {new Date().getUTCFullYear()} {config.identity.name}
          </small>
        </footer>
      </div>
    </StoreContext.Provider>
  );
}
export function RequireCustomer({
  children,
  loading,
}: {
  children: ReactNode;
  loading?: ReactNode;
}) {
  const { user, checking, config } = useStore();
  const path = usePathname();
  if (!config.features.customer_accounts)
    return (
      <Empty
        title="Customer accounts are unavailable"
        text="You can still explore our catalogue."
      />
    );
  if (checking) return loading ?? <p role="status">Loading…</p>;
  if (!user)
    return (
      <Empty
        title="Sign in to continue"
        text="Your shopping starts with an enabled customer account."
      >
        <Link
          className="button"
          href={`/login?next=${encodeURIComponent(path)}`}
        >
          Sign in
        </Link>
      </Empty>
    );
  if (user.role !== "customer")
    return (
      <Empty
        title="Customer account required"
        text="Please use a customer account to shop."
      />
    );
  return children;
}
export function Empty({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <section className="empty">
      <h1>{title}</h1>
      <p>{text}</p>
      {children}
    </section>
  );
}
export function QueryState({
  query,
  loading,
}: {
  loading?: ReactNode;
  query: {
    isPending: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => unknown;
  };
}) {
  if (query.isPending) return loading ?? <p role="status">Loading…</p>;
  if (query.isError)
    return (
      <div className="error" role="alert">
        <p>{errorMessage(query.error)}</p>
        <button onClick={() => query.refetch()}>Retry</button>
      </div>
    );
  return null;
}
export function ProductGrid({
  products,
  purchaseActions = false,
  categoryNames = {},
  categoryAbovePrice = false,
}: {
  products: Product[];
  purchaseActions?: boolean;
  categoryNames?: Record<string, string>;
  categoryAbovePrice?: boolean;
}) {
  const { config } = useStore();
  return (
    <div className="product-grid">
      {products.map((p) => (
        <article className="product-card" key={p.id}>
          <Link href={`/products/${p.id}`} className="product-photo">
            {p.images[0] ? (
              <img
                src={image(p.images[0])}
                width="600"
                height="480"
                loading="lazy"
                alt={p.name}
              />
            ) : (
              <span>Image coming soon</span>
            )}
            {!p.available && (
              <span className="badge">Currently unavailable</span>
            )}
          </Link>
          <div className="product-meta">
            <h3>
              <Link href={`/products/${p.id}`}>{p.name}</Link>
            </h3>
            {categoryAbovePrice && categoryNames[p.category_id] && (
              <p className="product-category-label">
                {categoryNames[p.category_id]}
              </p>
            )}
            <span>{money(config, p.price_minor)}</span>
          </div>
          {!categoryAbovePrice && categoryNames[p.category_id] && (
            <p className="product-category-label">
              {categoryNames[p.category_id]}
            </p>
          )}
          <p className="product-description">{p.description}</p>
          {purchaseActions ? (
            <QuickAdd product={p} />
          ) : (
            <Link className="text-link" href={`/products/${p.id}`}>
              View product
            </Link>
          )}
        </article>
      ))}
    </div>
  );
}

function QuickAdd({ product }: { product: Product }) {
  const { user, config, checking, notice } = useStore();
  const cache = useQueryClient(),
    router = useRouter();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <>
      <button
        className="home-add-button"
        disabled={
          checking ||
          busy ||
          !product.available ||
          (!config.features.customer_accounts &&
            !config.features.guest_checkout)
        }
        onClick={async () => {
          if (!user && !config.features.guest_checkout) {
            rememberCart({
              product_id: product.id,
              variant_id: null,
              quantity: 1,
            });
            router.push(
              `/login?next=${encodeURIComponent(`/products/${product.id}`)}`,
            );
            return;
          }
          setBusy(true);
          setError("");
          try {
            const variants = await api.request<components["VariantResponse"][]>(
              `/products/${product.id}/variants`,
            );
            if (variants.length) {
              router.push(`/products/${product.id}`);
              notice(
                "Choose your preferred product option before adding it to your cart.",
              );
              return;
            }
            const request = user ? api.request : guestRequest;
            const lines =
              await request<components["CartItemResponse"][]>("/cart");
            const quantity =
              (lines.find(
                (line) => line.product_id === product.id && !line.variant_id,
              )?.quantity ?? 0) + 1;
            if (quantity > 100)
              throw new Error(
                "This product has reached the cart quantity limit.",
              );
            await request("/cart", {
              method: "PUT",
              body: JSON.stringify({
                product_id: product.id,
                variant_id: null,
                quantity,
              }),
            });
            await cache.invalidateQueries({ queryKey: ["private", "cart"] });
            notice(`${product.name} added to your cart.`);
          } catch (e) {
            setError(errorMessage(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <StoreIcon name="cart" width="17" height="17" />
        {busy ? "Adding…" : product.available ? "Add to cart" : "Unavailable"}
      </button>
      {error && (
        <p className="quick-add-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
