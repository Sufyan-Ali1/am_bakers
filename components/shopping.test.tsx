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
import { formatMoney } from "@retail/utils";
import type { components } from "@retail/types";
import profile from "../branding/am-bakers/config.json";
import { Checkout } from "./shopping";
import { api, guestRequest } from "./store";
const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
const state = vi.hoisted(() => ({
  user: null as {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null,
  checking: false,
  accepting: true,
  pickup: true,
  delivery: true,
  minimum: 0,
  methods: ["pay_at_pickup", "cash_on_delivery", "simulated_advance"],
}));
vi.mock("./store", async (original) => ({
  ...(await original<typeof import("./store")>()),
  api: { request: vi.fn() },
  guestRequest: vi.fn(),
  useStore: () => ({
    user: state.user,
    checking: state.checking,
    config: {
      ...profile,
      features: {
        ...profile.features,
        guest_checkout: true,
        store_pickup: true,
        home_delivery: true,
      },
      settings: {
        ...profile.settings,
        accepting_orders: state.accepting,
        pickup_available: state.pickup,
        delivery_available: state.delivery,
        minimum_order_minor: state.minimum,
        accepted_payment_methods: state.methods,
      },
    },
  }),
  ShoppingAccess: ({ children }: { children: React.ReactNode }) =>
    state.checking ? (
      <p role="status">Checking your session…</p>
    ) : (
      <>{children}</>
    ),
  image: (s: string) => s,
  money: (_: unknown, n: number) => formatMoney(n, "PKR", "en", 2),
}));
const lines = [
  {
    id: "line",
    created_at: "2026-12-01T00:00:00Z",
    product_id: "product",
    product_name: "Test product",
    product_images: [],
    variant_id: null,
    variant_name: null,
    quantity: 2,
    unit_price_minor: 12345,
    line_total_minor: 24690,
    available: true,
  },
];
let cache: QueryClient;
const saved = {
  id: "saved",
  details: { line: "Saved street", city: "Saved city", phone: "03001234567" },
};
beforeEach(() => {
  Object.assign(state, {
    user: null,
    checking: false,
    accepting: true,
    pickup: true,
    delivery: true,
    minimum: 0,
    methods: ["pay_at_pickup", "cash_on_delivery", "simulated_advance"],
  });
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
  vi.restoreAllMocks();
  vi.resetAllMocks();
});
async function setup(failFirst = false) {
  let attempts = 0;
  vi.mocked(api.request).mockResolvedValue([
    { id: "area", name: "Test delivery", charge_minor: 2500 },
  ]);
  vi.mocked(guestRequest).mockImplementation(async (path) => {
    if (path === "/cart") return lines;
    if (path === "/checkout") {
      if (failFirst && ++attempts === 1)
        throw new Error("Connection interrupted. Retry to recover your order.");
      return { id: "guest-order" };
    }
    throw new Error(`Unexpected request: ${path}`);
  });
  cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const view = render(
    <QueryClientProvider client={cache}>
      <Checkout />
    </QueryClientProvider>,
  );
  await screen.findByText("Test product × 2");
  fireEvent.change(screen.getByLabelText("Your name"), {
    target: { value: "Guest Buyer" },
  });
  fireEvent.change(screen.getByLabelText("Phone number"), {
    target: { value: "03001234567" },
  });
  expect(
    screen.queryByRole("option", { name: /simulated advance/i }),
  ).toBeNull();
  return view.container.querySelector("form")!;
}
it("places a pickup order without sign-in and reuses the same submission key after a connection failure", async () => {
  const form = await setup(true);
  fireEvent.change(screen.getByLabelText("Payment method"), {
    target: { value: "pay_at_pickup" },
  });
  fireEvent.click(
    screen.getByLabelText("I have reviewed the current items and totals."),
  );
  fireEvent.submit(form);
  await screen.findByText(/Connection interrupted/);
  expect(
    (screen.getByLabelText("Your name") as HTMLInputElement).disabled,
  ).toBe(true);
  fireEvent.submit(form);
  await waitFor(() =>
    expect(replace).toHaveBeenCalledWith("/guest/orders/guest-order"),
  );
  const calls = vi
    .mocked(guestRequest)
    .mock.calls.filter(([path]) => path === "/checkout");
  expect(calls).toHaveLength(2);
  expect(calls[0]![1]?.headers).toEqual(calls[1]![1]?.headers);
  expect(calls[0]![1]?.body).toBe(calls[1]![1]?.body);
  expect(JSON.parse(calls[0]![1]!.body as string)).toEqual({
    fulfilment: "pickup",
    payment_method: "pay_at_pickup",
    contact: { name: "Guest Buyer", phone: "03001234567" },
  });
});
it("sends entered guest delivery details instead of requiring a saved account address", async () => {
  const form = await setup();
  fireEvent.change(screen.getByLabelText("Fulfilment"), {
    target: { value: "delivery" },
  });
  fireEvent.change(screen.getByLabelText("Delivery address"), {
    target: { value: "Test street" },
  });
  fireEvent.change(screen.getByLabelText("City"), {
    target: { value: "Test city" },
  });
  await screen.findByRole("option", { name: /Test delivery/ });
  fireEvent.change(screen.getByLabelText("Delivery area"), {
    target: { value: "area" },
  });
  fireEvent.change(screen.getByLabelText("Payment method"), {
    target: { value: "cash_on_delivery" },
  });
  fireEvent.click(
    screen.getByLabelText("I have reviewed the current items and totals."),
  );
  fireEvent.submit(form);
  await waitFor(() =>
    expect(replace).toHaveBeenCalledWith("/guest/orders/guest-order"),
  );
  const call = vi
    .mocked(guestRequest)
    .mock.calls.find(([path]) => path === "/checkout")!;
  expect(JSON.parse(call[1]!.body as string).delivery_address).toEqual({
    line: "Test street",
    city: "Test city",
    phone: "03001234567",
  });
  expect(JSON.parse(call[1]!.body as string).address_id).toBeUndefined();
});
function mount() {
  cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={cache}>
      <Checkout />
    </QueryClientProvider>,
  );
}
const review = () => screen.getByRole("checkbox") as HTMLInputElement;
const place = () =>
  screen.getByRole("button", { name: "Place order" }) as HTMLButtonElement;
function submit() {
  fireEvent.submit(place().closest("form")!);
}
function select(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function checkoutCalls(request = guestRequest) {
  return vi.mocked(request).mock.calls.filter(([path]) => path === "/checkout");
}

it("keeps session loading, cart loading, failure with Retry, and empty states distinct", async () => {
  state.checking = true;
  const view = mount();
  expect(screen.getByRole("status").textContent).toBe("Checking your session…");
  expect(view.container.querySelector("form")).toBeNull();
  expect(guestRequest).not.toHaveBeenCalled();
  let reject!: (error: Error) => void;
  state.checking = false;
  vi.mocked(guestRequest)
    .mockImplementationOnce(
      () =>
        new Promise((_, fail) => {
          reject = fail;
        }),
    )
    .mockResolvedValue([]);
  view.rerender(
    <QueryClientProvider client={cache}>
      <Checkout />
    </QueryClientProvider>,
  );
  expect(screen.getByRole("status").textContent).toBe("Loading…");
  expect(view.container.querySelector("form")).toBeNull();
  reject(new Error("Cart request failed"));
  await screen.findByText("Cart request failed");
  expect(screen.queryByText("Your cart is empty")).toBeNull();
  expect(view.container.querySelector("form")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByRole("heading", { name: "Your cart is empty" });
  expect(view.container.querySelector("form")).toBeNull();
});

it("shows pending delivery until an area is selected and uses server totals, variants and thumbnails", async () => {
  await setup();
  cache.setQueryData(
    ["private", "cart", "guest"],
    [
      {
        ...lines[0],
        variant_name: "Large",
        product_images: ["/test.png"],
        line_total_minor: 24701,
      },
    ],
  );
  select("Fulfilment", "delivery");
  const summary = screen.getByRole("complementary", { name: "Order summary" });
  await within(summary).findByText("Large");
  expect(within(summary).getByText("Pending")).toBeTruthy();
  expect(within(summary).getByText("Pending delivery")).toBeTruthy();
  expect(within(summary).getAllByText(/247\.01/)).toHaveLength(2);
  expect(summary.querySelector("img")?.getAttribute("src")).toBe("/test.png");
  expect(
    within(summary)
      .getByRole("link", { name: "Edit cart" })
      .getAttribute("href"),
  ).toBe("/cart");
  expect(place().disabled).toBe(true);
  expect(review().disabled).toBe(true);
  await screen.findByRole("option", { name: /Test delivery/ });
  select("Delivery area", "area");
  await within(summary).findByText(/272\.01/);
  expect(within(summary).queryByText("Pending delivery")).toBeNull();
});

it.each(["pickup", "delivery"])(
  "preserves customer %s with profile and saved addresses",
  async (fulfilment) => {
    state.user = {
      id: "customer",
      name: "Customer Buyer",
      email: "buyer@example.invalid",
      role: "customer",
    };
    vi.mocked(api.request).mockImplementation(async (path) => {
      if (path === "/cart") return lines;
      if (path === "/delivery-areas")
        return [{ id: "area", name: "Local area", charge_minor: 2500 }];
      if (path === "/me/addresses") return [saved];
      if (path === "/checkout") return { id: "customer-order" };
      throw new Error(`Unexpected request ${path}`);
    });
    mount();
    await screen.findByText("Test product × 2");
    expect(screen.getByText(/Customer Buyer/)).toBeTruthy();
    expect(screen.queryByLabelText("Your name")).toBeNull();
    expect(
      screen
        .getByRole("link", { name: "Update your profile" })
        .getAttribute("href"),
    ).toBe("/account");
    if (fulfilment === "delivery") {
      select("Fulfilment", "delivery");
      await screen.findByRole("option", { name: /Saved street/ });
      select("Saved address", "saved");
      select("Delivery area", "area");
    } else
      expect(
        screen.getByText(`Pickup at ${profile.identity.address}`),
      ).toBeTruthy();
    select(
      "Payment method",
      fulfilment === "pickup" ? "pay_at_pickup" : "cash_on_delivery",
    );
    fireEvent.click(review());
    submit();
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/account/orders/customer-order"),
    );
    const body = JSON.parse(checkoutCalls(api.request)[0]![1]!.body as string);
    expect(body).toEqual({
      fulfilment,
      payment_method:
        fulfilment === "pickup" ? "pay_at_pickup" : "cash_on_delivery",
      ...(fulfilment === "delivery"
        ? { address_id: "saved", delivery_area_id: "area" }
        : {}),
    });
    expect(guestRequest).not.toHaveBeenCalled();
  },
);

it("keeps the existing add-address dialog and selects the saved new address", async () => {
  state.user = {
    id: "customer",
    name: "Buyer",
    email: "buyer@example.invalid",
    role: "customer",
  };
  let addresses: components["AddressResponse"][] = [];
  const newAddress = {
    id: "new",
    created_at: "2026-12-01T00:00:00Z",
    details: { line: "New street", city: "New city", phone: "03001234567" },
  };
  vi.mocked(api.request).mockImplementation(async (path, init) => {
    if (path === "/cart") return lines;
    if (path === "/delivery-areas") return [];
    if (path === "/me/addresses" && init?.method === "POST") {
      addresses = [newAddress];
      return newAddress;
    }
    if (path === "/me/addresses") return addresses;
    throw new Error(`Unexpected request ${path}`);
  });
  mount();
  await screen.findByText("Test product × 2");
  select("Fulfilment", "delivery");
  fireEvent.click(screen.getByRole("button", { name: "Add new address" }));
  const dialog = screen.getByRole("dialog", { name: "Add a new address" });
  for (const [label, value] of [
    ["Address line", "New street"],
    ["City", "New city"],
    ["Phone", "03001234567"],
  ])
    fireEvent.change(within(dialog).getByLabelText(label!), {
      target: { value },
    });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(
    (screen.getByLabelText("Saved address") as HTMLSelectElement).value,
  ).toBe("new");
  expect(checkoutCalls(api.request)).toHaveLength(0);
});

it("filters payment and fulfilment choices using business configuration", async () => {
  state.pickup = false;
  state.methods = ["pay_at_pickup", "simulated_advance"];
  await setup();
  expect(screen.queryByRole("option", { name: "Store pickup" })).toBeNull();
  expect(screen.queryByRole("option", { name: /pay at pickup/ })).toBeNull();
  expect(
    screen.queryByRole("option", { name: /simulated advance/ }),
  ).toBeNull();
  expect(screen.getByText(/No supported payment methods/)).toBeTruthy();
  expect(place().disabled).toBe(true);
});

it.each(["unavailable", "closed", "minimum", "fulfilment"])(
  "blocks checkout for %s restrictions",
  async (restriction) => {
    if (restriction === "closed") state.accepting = false;
    if (restriction === "minimum") state.minimum = 50000;
    if (restriction === "fulfilment") {
      state.pickup = false;
      state.delivery = false;
    }
    await setup();
    if (restriction === "unavailable") {
      cache.setQueryData(
        ["private", "cart", "guest"],
        [{ ...lines[0], available: false }],
      );
      await screen.findByText(/Unavailable. Remove this item/);
    }
    expect(place().disabled).toBe(true);
    submit();
    expect(checkoutCalls()).toHaveLength(0);
    expect(
      screen.getByRole("link", { name: "Edit cart" }).getAttribute("href"),
    ).toBe("/cart");
  },
);

it("clears review after a changed server price and requires renewed confirmation", async () => {
  await setup();
  select("Payment method", "pay_at_pickup");
  fireEvent.click(review());
  const changed = [
    { ...lines[0], unit_price_minor: 13000, line_total_minor: 26000 },
  ];
  vi.mocked(guestRequest).mockImplementation(async (path) =>
    path === "/cart" ? changed : { id: "changed-order" },
  );
  submit();
  await screen.findByText(/Review the current items and totals below/);
  expect(review().checked).toBe(false);
  expect(checkoutCalls()).toHaveLength(0);
  expect(screen.getAllByText(/260\.00/).length).toBeGreaterThan(0);
  fireEvent.click(review());
  submit();
  await waitFor(() =>
    expect(replace).toHaveBeenCalledWith("/guest/orders/changed-order"),
  );
});

it("clears review after a delivery charge change and revalidates the new total", async () => {
  await setup();
  select("Fulfilment", "delivery");
  select("Delivery address", "Street");
  select("City", "City");
  await screen.findByRole("option", { name: /Test delivery/ });
  select("Delivery area", "area");
  select("Payment method", "cash_on_delivery");
  fireEvent.click(review());
  vi.mocked(api.request).mockResolvedValue([
    { id: "area", name: "Test delivery", charge_minor: 3500 },
  ]);
  submit();
  await screen.findByText(/The delivery charge has changed/);
  expect(review().checked).toBe(false);
  expect(checkoutCalls()).toHaveLength(0);
  expect(screen.getByText(/281\.90/)).toBeTruthy();
  fireEvent.click(review());
  submit();
  await waitFor(() => expect(checkoutCalls()).toHaveLength(1));
});

it("prevents duplicate submissions while a checkout request is pending", async () => {
  await setup();
  select("Payment method", "pay_at_pickup");
  fireEvent.click(review());
  let resolve!: (order: unknown) => void;
  vi.mocked(guestRequest).mockImplementation(async (path) =>
    path === "/cart"
      ? lines
      : new Promise((done) => {
          resolve = done;
        }),
  );
  const form = place().closest("form")!;
  fireEvent.submit(form);
  fireEvent.submit(form);
  await waitFor(() => expect(checkoutCalls()).toHaveLength(1));
  expect(
    (screen.getByRole("button", { name: "Submitting…" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  resolve({ id: "only-order" });
  await waitFor(() =>
    expect(replace).toHaveBeenCalledWith("/guest/orders/only-order"),
  );
});

it("retries failed delivery-area requests without submitting the checkout form", async () => {
  vi.mocked(guestRequest).mockResolvedValue(lines);
  vi.mocked(api.request)
    .mockRejectedValueOnce(new Error("Delivery areas could not load"))
    .mockResolvedValue([
      { id: "area", name: "Recovered delivery area", charge_minor: 2500 },
    ]);
  mount();
  await screen.findByText("Test product × 2");
  select("Fulfilment", "delivery");
  await screen.findByText("Delivery areas could not load");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByRole("option", { name: /Recovered delivery area/ });
  expect(checkoutCalls()).toHaveLength(0);
  expect(place().disabled).toBe(true);
});
