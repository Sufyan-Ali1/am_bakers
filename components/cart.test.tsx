// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { components } from "@retail/types";
import profile from "../branding/am-bakers/config.json";
import { Cart } from "./shopping";
import { api, guestRequest } from "./store";
const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  notice: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("./account", () => ({
  AddressDialog: () => null,
  useAddresses: () => ({ data: [] }),
}));
vi.mock("./store", async (original) => ({
  ...(await original<typeof import("./store")>()),
  api: { request: vi.fn() },
  guestRequest: vi.fn(),
  useStore: () => ({
    user: state.user,
    checking: false,
    notice: state.notice,
    config: {
      ...profile,
      features: { ...profile.features, guest_checkout: true },
    },
  }),
  ShoppingAccess: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
const line: components["CartItemResponse"] = {
  id: "line",
  created_at: "2026-12-01T00:00:00Z",
  product_id: "product",
  product_name: "Test product",
  product_images: [],
  variant_id: "variant",
  variant_name: "Large",
  quantity: 2,
  unit_price_minor: 12345,
  line_total_minor: 24690,
  available: true,
};
let cache: QueryClient;
function mount() {
  cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={cache}>
      <Cart />
    </QueryClientProvider>,
  );
}
afterEach(() => {
  cleanup();
  cache?.clear();
  vi.resetAllMocks();
});
describe.each(["guest", "customer"])("%s cart", (identity) => {
  beforeEach(() => {
    state.user = identity === "customer" ? { id: "customer" } : null;
  });
  const request = () =>
    vi.mocked(identity === "customer" ? api.request : guestRequest);
  it("distinguishes loading, failed requests, retry and empty carts", async () => {
    let reject!: (error: Error) => void;
    request()
      .mockImplementationOnce(
        () =>
          new Promise((_, fail) => {
            reject = fail;
          }),
      )
      .mockResolvedValue([]);
    mount();
    expect(screen.getByRole("status").textContent).toBe("Loading…");
    expect(screen.queryByText("Your cart is empty")).toBeNull();
    expect(screen.queryByText(/items in your cart/)).toBeNull();
    reject(new Error("Cart could not load"));
    await screen.findByRole("alert");
    expect(screen.queryByText("Your cart is empty")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("heading", { name: "Your cart is empty" });
    expect(screen.getByText("0 items in your cart")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Continue shopping" })
        .getAttribute("href"),
    ).toBe("/shop");
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(screen.queryByText("Continue to checkout")).toBeNull();
    expect(
      vi.mocked(identity === "customer" ? guestRequest : api.request),
    ).not.toHaveBeenCalled();
  });
  it("uses server line totals and keeps variants distinct when updating", async () => {
    const other = {
      ...line,
      id: "second",
      variant_id: "small",
      variant_name: "Small",
      quantity: 1,
      line_total_minor: 10001,
    };
    request().mockResolvedValue([line, other]);
    mount();
    await screen.findByText("3 items in your cart");
    const summary = screen.getByRole("complementary");
    expect(within(summary).getByText(/346\.91/)).toBeTruthy();
    expect(
      within(summary).getByText("Delivery is calculated at checkout."),
    ).toBeTruthy();
    expect(
      within(summary)
        .getByRole("link", { name: /Continue to checkout/ })
        .getAttribute("href"),
    ).toBe("/checkout");
    fireEvent.change(
      screen.getByRole("spinbutton", {
        name: "Quantity for Test product, Small",
      }),
      { target: { value: "3" } },
    );
    await waitFor(() =>
      expect(request()).toHaveBeenCalledWith("/cart", {
        method: "PUT",
        body: JSON.stringify({
          product_id: "product",
          variant_id: "small",
          quantity: 3,
        }),
      }),
    );
  });
  it("enforces whole numbers and the 1–100 boundaries", async () => {
    request().mockResolvedValue([{ ...line, quantity: 1 }]);
    mount();
    const input = await screen.findByRole("spinbutton");
    expect(
      (screen.getByRole("button", { name: /Decrease/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    for (const value of ["0", "101", "1.5", ""])
      fireEvent.change(input, { target: { value } });
    expect(request()).toHaveBeenCalledTimes(1);
    request().mockResolvedValue([{ ...line, quantity: 100 }]);
    fireEvent.change(input, { target: { value: "100" } });
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: /Increase/ }) as HTMLButtonElement)
          .disabled,
      ).toBe(true),
    );
    fireEvent.click(screen.getByRole("button", { name: /Decrease/ }));
    await waitFor(() =>
      expect(request()).toHaveBeenCalledWith("/cart", {
        method: "PUT",
        body: JSON.stringify({
          product_id: "product",
          variant_id: "variant",
          quantity: 99,
        }),
      }),
    );
  });
  it("disables mutations while pending and preserves the cart after a failed mutation", async () => {
    let reject!: (error: Error) => void;
    request().mockResolvedValue([line]);
    mount();
    await screen.findByRole("spinbutton");
    request().mockImplementationOnce(
      () =>
        new Promise((_, fail) => {
          reject = fail;
        }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Increase/ }));
    expect((screen.getByRole("spinbutton") as HTMLInputElement).disabled).toBe(
      true,
    );
    expect(
      (screen.getByRole("button", { name: /Remove/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    reject(new Error("Update failed"));
    await screen.findByText("Update failed");
    expect((screen.getByRole("spinbutton") as HTMLInputElement).value).toBe(
      "2",
    );
    expect(
      (screen.getByRole("button", { name: /Remove/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: /Increase/ }));
    await waitFor(() =>
      expect(request()).toHaveBeenCalledWith("/cart", {
        method: "PUT",
        body: JSON.stringify({
          product_id: "product",
          variant_id: "variant",
          quantity: 3,
        }),
      }),
    );
  });
  it("blocks checkout for unavailable items, retains Remove and becomes empty after removal", async () => {
    request().mockResolvedValue([{ ...line, available: false }]);
    mount();
    await screen.findByText("Unavailable. Remove this item before checkout.");
    expect((screen.getByRole("spinbutton") as HTMLInputElement).disabled).toBe(
      true,
    );
    expect(
      screen.queryByRole("link", { name: /Continue to checkout/ }),
    ).toBeNull();
    expect(
      (
        screen.getByRole("button", {
          name: /Continue to checkout/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    request().mockRejectedValueOnce(new Error("Removal failed"));
    fireEvent.click(screen.getByRole("button", { name: /Remove/ }));
    await screen.findByText("Removal failed");
    expect(screen.getByRole("spinbutton")).toBeTruthy();
    expect(
      screen.queryByRole("link", { name: /Continue to checkout/ }),
    ).toBeNull();
    request().mockResolvedValue([]);
    fireEvent.click(screen.getByRole("button", { name: /Remove/ }));
    await screen.findByRole("heading", { name: "Your cart is empty" });
    expect(request()).toHaveBeenCalledWith("/cart/line", { method: "DELETE" });
    expect(screen.queryByRole("complementary")).toBeNull();
  });
  it("retains the refresh notice when price or availability changes", async () => {
    request().mockResolvedValue([line]);
    mount();
    await screen.findByRole("spinbutton");
    request().mockResolvedValue([
      { ...line, unit_price_minor: 13000, line_total_minor: 26000 },
    ]);
    await cache.invalidateQueries({ queryKey: ["private", "cart"] });
    await waitFor(() =>
      expect(state.notice).toHaveBeenCalledWith(
        "Your cart has been refreshed. Please review current prices and availability.",
      ),
    );
  });
});
