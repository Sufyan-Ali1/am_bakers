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
import { formatMoney } from "@retail/utils";
import profile from "../branding/am-bakers/config.json";
import { OrderDetail } from "./account";
import { api } from "./store";
vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("./store", async (original) => ({
  ...(await original<typeof import("./store")>()),
  api: { request: vi.fn() },
  useStore: () => ({ user: { id: "buyer" }, config: profile }),
  RequireCustomer: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  money: (config: typeof profile, value: number) =>
    formatMoney(
      value,
      config.identity.currency,
      "en",
      config.identity.currency_minor_unit_exponent,
    ),
}));
const order = {
  id: "order",
  reference: "original",
  display_reference: "ORD-000123",
  created_at: "2026-12-01T00:00:00Z",
  status: "pending_confirmation",
  fulfilment: "pickup",
  currency: "USD",
  currency_minor_unit_exponent: 2,
  subtotal_minor: 24690,
  delivery_minor: 2500,
  total_minor: 27190,
  address: { line: "Saved historical street", city: "Test city" },
};
const detail = {
  order,
  items: [
    {
      id: "item",
      description: "Historical cake / Large",
      unit_price_minor: 12345,
      quantity: 2,
    },
  ],
  history: [
    {
      id: "history",
      status: "pending_confirmation",
      created_at: order.created_at,
    },
  ],
  payment: null,
};
let cache: QueryClient;
function mount(guest = false) {
  cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={cache}>
      <OrderDetail id="order" guest={guest} />
    </QueryClientProvider>,
  );
}
afterEach(() => {
  cleanup();
  cache?.clear();
  vi.resetAllMocks();
});
it.each([false, true])(
  "renders historical receipt and preserves guest=%s endpoint",
  async (guest) => {
    vi.mocked(api.request).mockResolvedValue(detail);
    mount(guest);
    await screen.findByRole("heading", { name: "Order ORD-000123" });
    expect(api.request).toHaveBeenCalledWith(
      guest ? "/guest/orders/order" : "/orders/order",
    );
    expect(screen.getByText("Historical cake / Large")).toBeTruthy();
    expect(screen.getByText(/Quantity 2/).textContent).toContain("$123.45");
    expect(screen.getAllByText("$246.90")).toHaveLength(2);
    expect(screen.getByText("$271.90")).toBeTruthy();
    expect(screen.getByText("Payment information pending")).toBeTruthy();
    expect(screen.getByText(profile.identity.address)).toBeTruthy();
    expect(
      screen
        .getByRole("list", { name: "Order stages" })
        .querySelector('[aria-current="step"]')?.textContent,
    ).toContain("pending confirmation");
    expect(!!screen.queryByRole("button", { name: "Cancel order" })).toBe(
      !guest,
    );
  },
);
it.each([
  "ready_for_pickup",
  "out_for_delivery",
  "completed",
  "rejected",
  "cancelled",
])("shows truthful %s progress", async (status) => {
  vi.mocked(api.request).mockResolvedValue({
    ...detail,
    order: {
      ...order,
      status,
      fulfilment: status === "out_for_delivery" ? "delivery" : "pickup",
    },
  });
  mount();
  await screen.findByRole("heading", { name: "Order ORD-000123" });
  if (["rejected", "cancelled"].includes(status)) {
    expect(screen.queryByRole("list", { name: "Order stages" })).toBeNull();
    expect(screen.getByRole("status").textContent).toContain(
      `This order was ${status}`,
    );
  } else
    expect(
      screen
        .getByRole("list", { name: "Order stages" })
        .querySelector('[aria-current="step"]')?.textContent,
    ).toContain(status.replaceAll("_", " "));
  expect(screen.queryByRole("button", { name: "Cancel order" })).toBeNull();
  if (status === "out_for_delivery")
    expect(screen.getByText("Saved historical street")).toBeTruthy();
});
it("shows simulated payment method and status separately", async () => {
  vi.mocked(api.request).mockResolvedValue({
    ...detail,
    payment: { method: "simulated_advance", status: "pending" },
  });
  mount();
  await screen.findByText("simulated advance");
  expect(screen.getByText("pending")).toBeTruthy();
  expect(screen.getByText(/No money is collected here/)).toBeTruthy();
});
it("distinguishes loading from failed requests and supports Retry", async () => {
  let reject!: (error: Error) => void;
  vi.mocked(api.request)
    .mockImplementationOnce(
      () =>
        new Promise((_, fail) => {
          reject = fail;
        }),
    )
    .mockResolvedValue(detail);
  mount();
  expect(screen.getByRole("status").textContent).toBe("Loading…");
  expect(screen.queryByRole("heading", { name: "Order total" })).toBeNull();
  reject(new Error("Receipt unavailable"));
  await screen.findByText("Receipt unavailable");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByRole("heading", { name: "Order total" });
});
it("blocks duplicate cancellation and refreshes the receipt after success", async () => {
  vi.mocked(api.request).mockResolvedValue(detail);
  mount();
  const cancel = await screen.findByRole("button", { name: "Cancel order" });
  let resolve!: () => void;
  vi.mocked(api.request).mockImplementation(async (_path, init) =>
    init?.method === "PATCH"
      ? new Promise<void>((done) => {
          resolve = done;
        })
      : { ...detail, order: { ...order, status: "cancelled" } },
  );
  fireEvent.click(cancel);
  fireEvent.click(cancel);
  expect(
    (screen.getByRole("button", { name: "Cancelling…" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  expect(
    vi
      .mocked(api.request)
      .mock.calls.filter(([, init]) => init?.method === "PATCH"),
  ).toHaveLength(1);
  resolve();
  await screen.findByText(/This order was cancelled/);
});
it("shows cancellation errors and permits another attempt", async () => {
  vi.mocked(api.request).mockResolvedValue(detail);
  mount();
  const cancel = await screen.findByRole("button", { name: "Cancel order" });
  vi.mocked(api.request).mockRejectedValue(new Error("Cancellation failed"));
  fireEvent.click(cancel);
  await screen.findByText("Cancellation failed");
  await waitFor(() =>
    expect(
      (
        screen.getByRole("button", {
          name: "Cancel order",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false),
  );
});
