// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ApiError } from "@retail/api-client";
import profile from "../branding/am-bakers/config.json";
import { Orders } from "./account";
import { api } from "./store";
const identity = vi.hoisted(() => ({ signedIn: false }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("./store", async (original) => ({
  ...(await original<typeof import("./store")>()),
  api: { request: vi.fn() },
  useStore: () => ({
    user: identity.signedIn ? { id: "buyer", role: "customer" } : null,
    checking: false,
    config: {
      ...profile,
      features: { ...profile.features, guest_checkout: true },
    },
  }),
  RequireCustomer: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  ShoppingAccess: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  Empty: ({
    title,
    children,
  }: {
    title: string;
    children: React.ReactNode;
  }) => (
    <div>
      {title}
      {children}
    </div>
  ),
}));
function show(accountOnly = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <Orders accountOnly={accountOnly} />
    </QueryClientProvider>,
  );
}
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  identity.signedIn = false;
});
const row = {
  id: "order-1",
  created_at: "2026-12-01T00:00:00Z",
  reference: "original",
  display_reference: "ORD-000001",
  status: "confirmed",
  fulfilment: "pickup",
  currency: "PKR",
  currency_minor_unit_exponent: 2,
  total_minor: 12345,
};
it("lets a guest return to their browser-scoped orders and open a receipt", async () => {
  vi.mocked(api.request).mockResolvedValue({
    items: [row],
    total: 1,
    page: 1,
    page_size: 10,
  });
  show();
  const receipt = await screen.findByRole("link", { name: /ORD-000001/ });
  expect(receipt.getAttribute("href")).toBe("/guest/orders/order-1");
  expect(api.request).toHaveBeenCalledWith("/guest/orders?page=1&page_size=10");
  expect(screen.getByRole("link", { name: /Sign in to see/ })).toBeTruthy();
});
it("shows only account orders when signed in and supports pagination", async () => {
  identity.signedIn = true;
  vi.mocked(api.request).mockResolvedValue({
    items: [row],
    total: 12,
    page: 1,
    page_size: 10,
  });
  show();
  expect(
    (await screen.findByRole("link", { name: /ORD-000001/ })).getAttribute(
      "href",
    ),
  ).toBe("/account/orders/order-1");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() =>
    expect(api.request).toHaveBeenCalledWith("/me/orders?page=2&page_size=10"),
  );
  expect(
    screen.queryByRole("group", { name: "Order history type" }),
  ).toBeNull();
  expect(screen.queryByRole("button", { name: "Account orders" })).toBeNull();
  expect(screen.queryByText("Guest orders in this browser")).toBeNull();
  expect(api.request).not.toHaveBeenCalledWith(
    "/guest/orders?page=1&page_size=10",
  );
});

it("uses the account shell and historical currency on the account-only history URL", async () => {
  identity.signedIn = true;
  vi.mocked(api.request).mockResolvedValue({
    items: [{ ...row, currency: "USD" }],
    total: 1,
  });
  show(true);
  const receipt = await screen.findByRole("link", { name: /ORD-000001/ });
  expect(receipt.textContent).toContain("$123.45");
  expect(receipt.textContent).toContain("View receipt");
  expect(receipt.querySelector("img")).toBeNull();
  const nav = screen.getByRole("navigation", { name: "Account navigation" });
  const current = nav.querySelector('[aria-current="page"]');
  expect(current?.textContent).toBe("My orders");
  expect(current?.getAttribute("href")).toBe("/account/orders");
});
it("keeps loading separate from empty history and refreshes", async () => {
  let finish!: (value: unknown) => void;
  vi.mocked(api.request).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  show();
  expect(screen.getByText("Loading…")).toBeTruthy();
  expect(screen.queryByText("No orders yet")).toBeNull();
  finish({ items: [], total: 0 });
  await screen.findByText("No orders yet");
  expect(
    screen.queryByRole("complementary", { name: "Your account" }),
  ).toBeNull();
  vi.mocked(api.request).mockResolvedValue({ items: [row], total: 1 });
  fireEvent.click(screen.getByRole("button", { name: "Refresh orders" }));
  await screen.findByRole("link", { name: /ORD-000001/ });
});
it("distinguishes expired browser access from an empty history", async () => {
  vi.mocked(api.request).mockRejectedValue(new ApiError(401, {}));
  show();
  await screen.findByText("No guest order history available");
  expect(screen.queryByText("No orders yet")).toBeNull();
  expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
});
it("shows a recoverable failure with retry and preserves the history URL", async () => {
  vi.mocked(api.request)
    .mockRejectedValueOnce(new Error("History unavailable"))
    .mockRejectedValueOnce(new Error("History unavailable"))
    .mockResolvedValue({ items: [row], total: 1 });
  show();
  await screen.findByText("History unavailable", {}, { timeout: 4000 });
  expect(screen.queryByText("No orders yet")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByRole("link", { name: /ORD-000001/ });
});
