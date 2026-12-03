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
import config from "../branding/am-bakers/config.json";
import { CakeRequest } from "./cakes";
import { api } from "./store";
const pushed = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushed }) }));
vi.mock("./account", async (original) => ({
  ...(await original<typeof import("./account")>()),
  AccountNav: () => null,
  AddressDialog: () => null,
  useAddresses: () => ({ data: [] }),
}));
vi.mock("./store", () => ({
  api: { cakePricing: vi.fn(), cakeEstimate: vi.fn(), request: vi.fn() },
  useStore: () => ({
    config,
    user: { name: "Cake customer", role: "customer" },
  }),
  RequireCustomer: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  QueryState: () => null,
  Empty: () => null,
  image: (s: string) => s,
  errorMessage: (e: unknown) => (e instanceof Error ? e.message : "Failed"),
  money: (_: unknown, n: number) => formatMoney(n, "PKR", "en", 2),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("submits selected IDs and the displayed server estimate with design instructions", async () => {
  vi.mocked(api.cakePricing).mockResolvedValue({
    version: 7,
    currency: "PKR",
    exponent: 2,
    pricing: {
      enabled: true,
      sizes: [{ id: "1lb", name: "1 pound", price_minor: 90000, active: true }],
      flavours: [
        { id: "vanilla", name: "Vanilla", price_minor: 0, active: true },
      ],
      groups: [],
    },
  });
  vi.mocked(api.cakeEstimate).mockResolvedValue({
    version: 7,
    currency: "PKR",
    exponent: 2,
    lines: [
      {
        kind: "size",
        group: "Cake size",
        option_id: "1lb",
        name: "1 pound",
        price_minor: 90000,
      },
    ],
    subtotal_minor: 90000,
    delivery_minor: 0,
    total_minor: 90000,
    generated_at: "2026-12-01T00:00:00Z",
  });
  vi.mocked(api.request).mockImplementation(async (path) =>
    path === "/delivery-areas" ? [] : { id: "booking-created" },
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const { container } = render(
    <QueryClientProvider client={client}>
      <CakeRequest />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("radio", { name: /1 pound/ }));
  fireEvent.click(screen.getByRole("radio", { name: /Vanilla/ }));
  await screen.findByText("Estimated total");
  fireEvent.change(screen.getByLabelText("Phone"), {
    target: { value: "1234567890" },
  });
  fireEvent.change(screen.getByLabelText(/Required date and time/), {
    target: { value: "2033-01-01T12:00" },
  });
  fireEvent.change(screen.getByLabelText("Special instructions (Optional)"), {
    target: { value: "Blue birthday design" },
  });
  await waitFor(() =>
    expect(
      (
        screen.getByRole("button", {
          name: "Request Final Quotation",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false),
  );
  fireEvent.submit(container.querySelector("form")!);
  await waitFor(() =>
    expect(pushed).toHaveBeenCalledWith(
      "/account/cakes/booking-created?submitted=1",
    ),
  );
  const sent = vi
    .mocked(api.request)
    .mock.calls.find(([path]) => path === "/cake-bookings");
  const payload = JSON.parse(String(sent![1]!.body));
  expect(payload.selection).toEqual({
    size_id: "1lb",
    flavour_id: "vanilla",
    extras: [],
    expected_version: 7,
  });
  expect(payload.expected_total_minor).toBe(90000);
  expect(payload.design).toBe(
    "Custom 1 pound Vanilla cake. Blue birthday design",
  );
  expect(payload.instructions).toBe("Blue birthday design");
  expect(payload.reference_media_ids).toEqual([]);
  expect(payload).not.toHaveProperty("quote_minor");
});

it("shows a simple submission success view and keeps the full request accessible separately", async () => {
  const { CakeDetail } = await import("./cakes");
  vi.mocked(api.request).mockResolvedValue({
    id: "booking-success",
    created_at: "2026-12-02T00:00:00Z",
    required_at: "2033-01-01T12:00:00Z",
    status: "submitted",
    quote_minor: null,
    order_id: null,
    details: {
      flavour: "Vanilla",
      weight: "2 pounds",
      design: "Birthday design",
      fulfilment: "pickup",
      customer_name: "Test customer",
      customer_phone: "1234567890",
      reference_media_ids: [],
    },
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <CakeDetail id="booking-success" submitted />
    </QueryClientProvider>,
  );
  expect(
    await screen.findByRole("heading", {
      name: "Your cake request has been sent!",
    }),
  ).toBeTruthy();
  expect(screen.getAllByRole("img")).toHaveLength(1);
  expect(screen.queryByText("Your design")).toBeNull();
  expect(screen.queryByText("Final quotation")).toBeNull();
  expect(
    screen
      .getByRole("link", { name: "Your cake requests" })
      .getAttribute("href"),
  ).toBe("/account/cakes");
  view.rerender(
    <QueryClientProvider client={client}>
      <CakeDetail id="booking-success" />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("Birthday design")).toBeTruthy();
});

it("accepts the reviewed final quotation revision and keeps the original estimate visible", async () => {
  const { CakeDetail } = await import("./cakes");
  vi.mocked(api.request).mockImplementation(async (path) =>
    path.endsWith("/accept")
      ? { id: "converted-order" }
      : {
          id: "booking-1",
          created_at: "2026-12-01T00:00:00Z",
          required_at: "2033-01-01T00:00:00Z",
          status: "quoted",
          quote_minor: 95000,
          order_id: null,
          details: {
            customer_name: "Cake customer",
            customer_phone: "1234567890",
            flavour: "Vanilla",
            weight: "1 pound",
            design: "Blue birthday cake",
            fulfilment: "pickup",
            reference_media_ids: [],
            estimate: {
              version: 7,
              currency: "PKR",
              exponent: 2,
              lines: [
                {
                  kind: "size",
                  group: "Cake size",
                  option_id: "1lb",
                  name: "1 pound",
                  price_minor: 90000,
                },
              ],
              subtotal_minor: 90000,
              delivery_minor: 0,
              total_minor: 90000,
              generated_at: "2026-12-01T00:00:00Z",
            },
            quotation: {
              currency: "PKR",
              exponent: 2,
              amount_minor: 95000,
              delivery_minor: 0,
              total_minor: 95000,
              note: "Agreed blue decoration by phone",
              issued_at: "2026-12-01T01:00:00Z",
              revision: 2,
            },
          },
        },
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <CakeDetail id="booking-1" submitted />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("Original estimate")).toBeTruthy();
  expect(screen.getByText("Agreed blue decoration by phone")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Accept quotation" }));
  await waitFor(() =>
    expect(pushed).toHaveBeenCalledWith("/account/orders/converted-order"),
  );
  const accepted = vi
    .mocked(api.request)
    .mock.calls.find(([path]) => path.endsWith("/accept"));
  expect(JSON.parse(String(accepted![1]!.body))).toEqual({
    amount_minor: 95000,
    expected_revision: 2,
  });
});
