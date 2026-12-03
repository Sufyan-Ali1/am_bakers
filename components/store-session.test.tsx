// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { BusinessConfig, components } from "@retail/types";
import * as realtime from "@retail/api-client";
import { Account, Addresses, Orders } from "./account";
import { Cakes } from "./cakes";
import profile from "../branding/am-bakers/config.json";
import { api, RequireCustomer, ShoppingAccess, Store } from "./store";

const navigation = vi.hoisted(() => ({
  path: "/cart",
  router: { refresh: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => navigation.router,
  usePathname: () => navigation.path,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("./shop-menu", () => ({ ShopMenu: () => null }));
const config = {
  ...profile,
  version: 1,
  features: {
    ...profile.features,
    guest_checkout: true,
    live_order_tracking: false,
  },
} as BusinessConfig;

beforeEach(() => {
  navigation.path = "/cart";
  navigation.router.refresh.mockClear();
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it.each(["admin", "manager", "staff", "customer", null])(
  "uses the correct storefront identity for a %s API session",
  async (role) => {
    const request = vi
      .spyOn(api, "request")
      .mockImplementation(async (path) => {
        if (path === "/me") {
          if (!role) throw new Error("Signed out");
          return { id: "session-user", role } as components["ProfileResponse"];
        }
        if (path === "/guest/session") return { ok: true };
        if (path === "/guest/cart" || path === "/cart") return [];
        throw new Error(`Unexpected request: ${path}`);
      });
    render(
      <Store initial={config}>
        <ShoppingAccess>
          <p>Shopping is available</p>
        </ShoppingAccess>
        <RequireCustomer>
          <p>Customer profile is available</p>
        </RequireCustomer>
      </Store>,
    );
    await screen.findByText("Shopping is available");
    const footer = screen.getByRole("contentinfo");
    const contact = footer.querySelector("#store-contact");
    expect(contact?.textContent).toContain(config.identity.address);
    expect(footer.querySelectorAll('a[href="/contact"]')).toHaveLength(0);
    expect(screen.queryByRole("link", { name: "Visit & contact" })).toBeNull();
    if (config.identity.phone)
      expect(
        contact?.querySelector(`a[href="tel:${config.identity.phone}"]`),
      ).toBeTruthy();
    if (config.identity.email)
      expect(
        contact?.querySelector(`a[href="mailto:${config.identity.email}"]`),
      ).toBeTruthy();
    const customer = role === "customer";
    const link = within(screen.getByRole("banner")).getByRole("link", {
      name: customer ? "Profile" : "Sign in",
    });
    expect(link.getAttribute("href")).toBe(customer ? "/account" : "/login");
    expect(!!screen.queryByText("Customer profile is available")).toBe(
      customer,
    );
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith(
        customer ? "/cart" : "/guest/cart",
        ...(customer ? [] : [{}]),
      ),
    );
    expect(
      request.mock.calls.some(
        ([path]) => path === (customer ? "/guest/cart" : "/cart"),
      ),
    ).toBe(false);
  },
);

it.each([
  "/account/orders/order",
  "/guest/orders/order",
  "/checkout",
  "/cart",
  "/orders",
  "/shop",
])(
  "refreshes data without refreshing client receipt routes: %s",
  async (path) => {
    navigation.path = path;
    vi.spyOn(api, "config").mockResolvedValue(config);
    const request = vi
      .spyOn(api, "request")
      .mockImplementation(async (route) => {
        if (route === "/me") return { id: "customer", role: "customer" };
        if (route === "/cart") return [];
        throw new Error(`Unexpected request ${route}`);
      });
    vi.useFakeTimers();
    render(
      <Store initial={config}>
        <p>Stable content</p>
      </Store>,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(request).toHaveBeenCalledWith("/cart");
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("online"));
      await vi.advanceTimersByTimeAsync(31000);
    });
    expect(screen.getByText("Stable content")).toBeTruthy();
    if (path === "/shop") expect(navigation.router.refresh).toHaveBeenCalled();
    else expect(navigation.router.refresh).not.toHaveBeenCalled();
  },
);

it("updates query data on live events and reconnects without refreshing the order route", async () => {
  navigation.path = "/account/orders/order";
  const liveConfig = {
    ...config,
    features: { ...config.features, live_order_tracking: true },
  };
  vi.spyOn(api, "config").mockResolvedValue(liveConfig);
  const request = vi
    .spyOn(api, "request")
    .mockImplementation(async (path) =>
      path === "/me" ? { id: "buyer", role: "customer" } : [],
    );
  const subscription = vi
    .spyOn(realtime, "subscribeRealtime")
    .mockImplementation(() => () => {});
  render(
    <Store initial={liveConfig}>
      <p>Order stays open</p>
    </Store>,
  );
  await waitFor(() => expect(subscription).toHaveBeenCalled());
  await waitFor(() => expect(request).toHaveBeenCalledWith("/cart"));
  const initialCalls = request.mock.calls.length;
  const options = subscription.mock.calls.at(-1)![0];
  await act(async () => {
    options.onReconnect();
  });
  await waitFor(() =>
    expect(request.mock.calls.length).toBeGreaterThan(initialCalls),
  );
  await act(async () => {
    options.onEvent({} as Parameters<typeof options.onEvent>[0]);
  });
  expect(navigation.router.refresh).not.toHaveBeenCalled();
  expect(screen.getByText("Order stays open")).toBeTruthy();
});

it("keeps signed-in history scoped to the account with no browser-history switch", async () => {
  navigation.path = "/account/orders";
  vi.spyOn(api, "config").mockResolvedValue(config);
  const request = vi.spyOn(api, "request").mockImplementation(async (path) => {
    if (path === "/me") return { id: "buyer", role: "customer", name: "Buyer" };
    if (path === "/cart") return [];
    if (path.startsWith("/me/orders")) return { items: [], total: 0 };
    throw new Error(`Unexpected request ${path}`);
  });
  render(
    <Store initial={config}>
      <Orders accountOnly />
    </Store>,
  );
  await screen.findByRole("heading", { name: "No orders yet" });
  expect(
    screen.getByRole("complementary", { name: "Your account" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Guest orders in this browser" }),
  ).toBeNull();
  expect(
    request.mock.calls.some(([path]) => path.startsWith("/guest/orders")),
  ).toBe(false);
});

it.each(["overview", "orders", "addresses", "cakes", "profile"])(
  "shows the account shell with neutral cards during session loading: %s",
  async (section) => {
    navigation.path =
      section === "overview" ? "/account" : `/account/${section}`;
    vi.spyOn(api, "config").mockResolvedValue(config);
    let finish!: (value: unknown) => void;
    const request = vi
      .spyOn(api, "request")
      .mockImplementation(async (path) => {
        if (path === "/me")
          return new Promise((resolve) => {
            finish = resolve;
          });
        if (path.includes("orders")) return { items: [], total: 0 };
        return [];
      });
    const content =
      section === "orders" ? (
        <Orders accountOnly />
      ) : section === "addresses" ? (
        <Addresses />
      ) : section === "cakes" ? (
        <Cakes />
      ) : (
        <Account profileOnly={section === "profile"} />
      );
    render(<Store initial={config}>{content}</Store>);
    expect(
      screen.getByRole("navigation", { name: "Account navigation" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("status", { name: "Loading account content" }),
    ).toBeTruthy();
    expect(screen.queryByText("Checking your session…")).toBeNull();
    expect(screen.queryByRole("link", { name: "Help & support" })).toBeNull();
    expect(
      request.mock.calls.filter(
        ([path]) => path.startsWith("/me/") || path === "/cake-bookings",
      ),
    ).toHaveLength(0);
    await act(async () => {
      finish({ id: "buyer", role: "customer", name: "Test Buyer" });
    });
    await screen.findByText("Test Buyer");
    await waitFor(() =>
      expect(
        screen.queryByRole("status", { name: "Loading account content" }),
      ).toBeNull(),
    );
  },
);
it("replaces account placeholders with sign-in when session loading finishes signed out", async () => {
  navigation.path = "/account/orders";
  let reject!: (error: Error) => void;
  vi.spyOn(api, "config").mockResolvedValue(config);
  vi.spyOn(api, "request").mockImplementation(async (path) => {
    if (path === "/me")
      return new Promise((_resolve, failure) => {
        reject = failure;
      });
    return [];
  });
  render(
    <Store initial={config}>
      <Orders accountOnly />
    </Store>,
  );
  expect(
    screen.getByRole("status", { name: "Loading account content" }),
  ).toBeTruthy();
  await act(async () => {
    reject(new Error("Signed out"));
  });
  await screen.findByRole("heading", { name: "Sign in to continue" });
  expect(
    screen.queryByRole("navigation", { name: "Account navigation" }),
  ).toBeNull();
});
