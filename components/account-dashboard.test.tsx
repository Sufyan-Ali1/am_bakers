// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import profile from "../branding/am-bakers/config.json";
import { Account } from "./account";
import { api } from "./store";
const state = vi.hoisted(() => ({
  setUser: vi.fn(),
  notice: vi.fn(),
  push: vi.fn(),
  cakes: true,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: state.push }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("./store", async (original) => ({
  ...(await original<typeof import("./store")>()),
  api: { request: vi.fn() },
  useStore: () => ({
    user: {
      id: "customer",
      name: "Test Buyer",
      email: "buyer@example.invalid",
      phone: "03001234567",
      role: "customer",
    },
    config: {
      ...profile,
      features: { ...profile.features, custom_cake_booking: state.cakes },
    },
    setUser: state.setUser,
    notice: state.notice,
  }),
  RequireCustomer: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
const order = {
  id: "order",
  display_reference: "ORD-000123",
  reference: "old",
  created_at: "2026-12-01T00:00:00Z",
  currency: "USD",
  currency_minor_unit_exponent: 2,
  total_minor: 12345,
  status: "preparing",
};
let cache: QueryClient;
function mount(profileOnly = false) {
  cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={cache}>
      <Account profileOnly={profileOnly} />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  state.cakes = true;
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
  cache?.clear();
  vi.resetAllMocks();
});
it("shows real counts, historical prices and recent order links", async () => {
  vi.mocked(api.request).mockResolvedValue({
    items: [
      order,
      { ...order, id: "complete", status: "completed" },
      { ...order, id: "cancel", status: "cancelled" },
      { ...order, id: "rejected", status: "rejected" },
    ],
    total: 4,
  });
  mount();
  await screen.findByText("Welcome back, Test!");
  await screen.findByText("Total orders");
  expect(screen.getByRole("link", { name: /4\s*Total orders/ })).toBeTruthy();
  expect(screen.getByRole("link", { name: /1\s*Active orders/ })).toBeTruthy();
  expect(api.request).toHaveBeenCalledWith("/me/orders?page=1&page_size=50");
  expect(screen.getAllByText(/\$123.45/)).toHaveLength(3);
  expect(screen.getAllByRole("link", { name: /ORD-000123/ })).toHaveLength(3);
  expect(
    screen
      .getAllByRole("link", { name: /ORD-000123/ })[0]!
      .getAttribute("href"),
  ).toBe("/account/orders/order");
  expect(screen.queryByText("Notifications")).toBeNull();
});
it("labels active counts honestly when history exceeds the fetched page", async () => {
  vi.mocked(api.request).mockResolvedValue({ items: [order], total: 75 });
  mount();
  await screen.findByText("Active in latest 50 orders");
  expect(screen.getByRole("link", { name: /75\s*Total orders/ })).toBeTruthy();
});
it("shows empty orders and hides cake actions when disabled", async () => {
  state.cakes = false;
  vi.mocked(api.request).mockResolvedValue({ items: [], total: 0 });
  mount();
  await screen.findByText("No orders yet");
  expect(screen.queryByText("Customize a cake")).toBeNull();
  expect(screen.queryByText("Cake requests")).toBeNull();
});
it("keeps failures distinct from empty orders and retries", async () => {
  vi.mocked(api.request)
    .mockRejectedValueOnce(new Error("Orders unavailable"))
    .mockResolvedValue({ items: [], total: 0 });
  mount();
  await screen.findByText("Orders unavailable");
  expect(screen.queryByText("No orders yet")).toBeNull();
  expect(screen.queryByText("Total orders")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByText("No orders yet");
});
it("opens the existing add-address dialog", async () => {
  vi.mocked(api.request).mockResolvedValue({ items: [], total: 0 });
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Add address" }));
  const dialog = screen.getByRole("dialog", { name: "Add a new address" });
  expect(within(dialog).getByLabelText("Address line")).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("retains profile editing on the personal-details route", async () => {
  vi.mocked(api.request).mockResolvedValue({
    id: "customer",
    name: "Updated",
    role: "customer",
  });
  const view = mount(true);
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Updated" },
  });
  fireEvent.submit(view.container.querySelector("form")!);
  await waitFor(() =>
    expect(state.notice).toHaveBeenCalledWith("Profile saved."),
  );
  expect(api.request).toHaveBeenCalledWith("/me", {
    method: "PATCH",
    body: JSON.stringify({ name: "Updated", phone: "03001234567" }),
  });
  expect(state.setUser).toHaveBeenCalled();
  expect(api.request).not.toHaveBeenCalledWith(
    "/me/orders?page=1&page_size=50",
  );
});
it("shows sign-out errors and signs out through the existing API", async () => {
  vi.mocked(api.request).mockImplementation(async (path) => {
    if (path === "/auth/logout") throw new Error("Sign out failed");
    return { items: [], total: 0 };
  });
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await screen.findByText("Sign out failed");
  expect(state.push).not.toHaveBeenCalled();
  vi.mocked(api.request).mockResolvedValue({});
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await waitFor(() => expect(state.push).toHaveBeenCalledWith("/shop"));
  expect(state.setUser).toHaveBeenCalledWith(null);
});

it("shows customer cake bookings and quotations alongside order cards", async () => {
  vi.mocked(api.request).mockImplementation(async (path) =>
    path === "/me/cake-bookings/summary"
      ? { total_bookings: 123, pending_quotations: 4 }
      : { items: [order], total: 7 },
  );
  mount();
  const cake = await screen.findByRole("link", { name: /123\s*Cake bookings/ });
  const quotes = screen.getByRole("link", { name: /4\s*Pending quotations/ });
  expect(cake.getAttribute("href")).toBe("/account/cakes");
  expect(quotes.getAttribute("href")).toBe("/account/cakes?status=quoted");
  expect(screen.getByRole("link", { name: /7\s*Total orders/ })).toBeTruthy();
});
it("keeps order cards usable when cake counts fail and retries cake counts", async () => {
  let failed = true;
  vi.mocked(api.request).mockImplementation(async (path) => {
    if (path === "/me/cake-bookings/summary") {
      if (failed) throw new Error("Cake totals unavailable");
      return { total_bookings: 0, pending_quotations: 0 };
    }
    return { items: [], total: 0 };
  });
  mount();
  await screen.findByText("Cake totals unavailable");
  expect(screen.getByRole("link", { name: /0\s*Total orders/ })).toBeTruthy();
  expect(screen.queryByText("Pending quotations")).toBeNull();
  failed = false;
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(
    await screen.findByRole("link", { name: /0\s*Pending quotations/ }),
  ).toBeTruthy();
});
it("does not load or show cake overview cards when custom cakes are disabled", async () => {
  state.cakes = false;
  vi.mocked(api.request).mockResolvedValue({ items: [], total: 0 });
  mount();
  await screen.findByText("No orders yet");
  expect(api.request).not.toHaveBeenCalledWith("/me/cake-bookings/summary");
  expect(screen.queryByText("Cake bookings")).toBeNull();
  expect(screen.queryByText("Pending quotations")).toBeNull();
});
