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
import { ApiError } from "@retail/api-client";
import config from "../branding/am-bakers/config.json";
import { CakeDetail } from "./cakes";
import { api } from "./store";
const state = vi.hoisted(() => ({
  checking: false,
  role: "customer" as string | null,
  push: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: state.push }) }));
vi.mock("./store", async (original) => ({
  ...(await original<typeof import("./store")>()),
  api: { request: vi.fn() },
  useStore: () => ({
    config,
    checking: state.checking,
    user: state.role
      ? {
          id: "buyer",
          name: "Buyer",
          email: "buyer@example.test",
          role: state.role,
        }
      : null,
  }),
  RequireCustomer: ({
    children,
    loading,
  }: {
    children: React.ReactNode;
    loading?: React.ReactNode;
  }) =>
    state.checking ? (
      loading
    ) : state.role === "customer" ? (
      children
    ) : (
      <p>Sign in to continue</p>
    ),
}));
let cache: QueryClient;
function mount(submitted = false) {
  cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={cache}>
      <CakeDetail id="cake-detail" submitted={submitted} />
    </QueryClientProvider>,
  );
}
afterEach(() => {
  cleanup();
  cache.clear();
  vi.resetAllMocks();
  state.checking = false;
  state.role = "customer";
});
const booking = {
  id: "cake-detail",
  status: "submitted",
  created_at: "2026-12-01T00:00:00Z",
  required_at: "2033-01-01T12:00:00Z",
  quote_minor: null as number | null,
  order_id: null as string | null,
  details: {
    flavour: "Vanilla",
    weight: "2 pounds",
    design: "Blue flowers\nWhite icing",
    fulfilment: "pickup",
    customer_name: "Buyer",
    customer_phone: "1234567890",
  },
};
it("uses the order detail banner, breadcrumbs, cards and optional-field fallbacks", async () => {
  vi.mocked(api.request).mockResolvedValue(booking);
  const { container } = mount();
  await screen.findByText("Awaiting review");
  expect(container.querySelector(".order-detail-banner h1")?.textContent).toBe(
    "Cake request details",
  );
  const crumb = screen.getByRole("navigation", { name: "Breadcrumb" });
  expect(crumb.querySelector('a[href="/account/cakes"]')?.textContent).toBe(
    "Cake requests",
  );
  expect(
    container.querySelectorAll(".order-detail-layout .order-detail-card")
      .length,
  ).toBe(3);
  expect(container.querySelector(".account-sidebar")).toBeNull();
  expect(
    screen
      .getByRole("link", { name: "Back to cake requests" })
      .getAttribute("href"),
  ).toBe("/account/cakes");
  expect(screen.getAllByText("None")).toHaveLength(2);
  expect(screen.queryByText("Reference images")).toBeNull();
  expect(screen.queryByText("Original estimate")).toBeNull();
  expect(screen.queryByRole("button", { name: "Accept quotation" })).toBeNull();
});
it.each(["confirmed", "rejected", "cancelled"])(
  "shows %s details without acceptance",
  async (status) => {
    vi.mocked(api.request).mockResolvedValue({
      ...booking,
      status,
      order_id: status === "confirmed" ? "order-1" : null,
      details: {
        ...booking.details,
        confirmation: { method: "phone" },
        reference_media_ids: ["private-1"],
      },
    });
    mount();
    await screen.findByText("Reference images");
    expect(screen.getByRole("img").getAttribute("src")).toContain(
      "/media/private-1/private",
    );
    expect(screen.getByText(/after your phone agreement/)).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Accept quotation" }),
    ).toBeNull();
    if (status === "confirmed")
      expect(
        screen
          .getByRole("link", { name: "View confirmed order" })
          .getAttribute("href"),
      ).toBe("/account/orders/order-1");
    else
      expect(
        screen.getByText(
          `This request is ${status}. Contact the store for assistance.`,
        ),
      ).toBeTruthy();
  },
);
it("displays historical currency and a zero quote and prevents duplicate acceptance", async () => {
  let resolve!: (value: unknown) => void;
  const quoted = {
    ...booking,
    status: "quoted",
    quote_minor: 0,
    details: {
      ...booking.details,
      quotation: {
        currency: "USD",
        exponent: 2,
        amount_minor: 0,
        delivery_minor: 250,
        total_minor: 250,
        revision: 4,
      },
    },
  };
  vi.mocked(api.request).mockImplementation(async (path) =>
    path.endsWith("/accept")
      ? new Promise((r) => {
          resolve = r;
        })
      : quoted,
  );
  mount(true);
  await screen.findByText(formatMoney(0, "USD", config.identity.locale, 2));
  expect(
    screen.getAllByText(formatMoney(250, "USD", config.identity.locale, 2)),
  ).toHaveLength(2);
  const button = screen.getByRole("button", { name: "Accept quotation" });
  fireEvent.click(button);
  fireEvent.click(button);
  expect((button as HTMLButtonElement).disabled).toBe(true);
  expect(
    vi.mocked(api.request).mock.calls.filter(([p]) => p.endsWith("/accept")),
  ).toHaveLength(1);
  expect(
    JSON.parse(
      String(
        vi
          .mocked(api.request)
          .mock.calls.find(([p]) => p.endsWith("/accept"))![1]!.body,
      ),
    ),
  ).toEqual({ amount_minor: 0, expected_revision: 4 });
  resolve({ id: "confirmed" });
  await waitFor(() =>
    expect(state.push).toHaveBeenCalledWith("/account/orders/confirmed"),
  );
});
it("refreshes a failed acceptance and sends the refreshed revision on retry", async () => {
  let revision = 1;
  vi.mocked(api.request).mockImplementation(async (path) => {
    if (path.endsWith("/accept")) {
      revision = 2;
      throw new Error("Quotation changed");
    }
    return {
      ...booking,
      status: "quoted",
      quote_minor: revision * 100,
      details: {
        ...booking.details,
        quotation: {
          currency: "USD",
          exponent: 2,
          amount_minor: revision * 100,
          delivery_minor: 0,
          total_minor: revision * 100,
          revision,
        },
      },
    };
  });
  mount();
  fireEvent.click(
    await screen.findByRole("button", { name: "Accept quotation" }),
  );
  await screen.findByText("Quotation changed");
  await screen.findAllByText(
    formatMoney(200, "USD", config.identity.locale, 2),
    { selector: "dd" },
  );
  await waitFor(() =>
    expect(
      (
        screen.getByRole("button", {
          name: "Accept quotation",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false),
  );
  fireEvent.click(screen.getByRole("button", { name: "Accept quotation" }));
  await waitFor(() =>
    expect(
      vi.mocked(api.request).mock.calls.filter(([p]) => p.endsWith("/accept")),
    ).toHaveLength(2),
  );
  const calls = vi
    .mocked(api.request)
    .mock.calls.filter(([p]) => p.endsWith("/accept"));
  expect(JSON.parse(String(calls[1]![1]!.body))).toEqual({
    amount_minor: 200,
    expected_revision: 2,
  });
});
it("shows loading placeholders and retries a detail failure", async () => {
  let reject!: (error: Error) => void;
  vi.mocked(api.request).mockImplementation(
    () =>
      new Promise((_r, fail) => {
        reject = fail;
      }),
  );
  mount();
  expect(screen.getByLabelText("Loading account content")).toBeTruthy();
  reject(new Error("Connection lost"));
  await screen.findByText("Connection lost");
  vi.mocked(api.request).mockResolvedValue(booking);
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByText("Awaiting review");
});
it.each([403, 404])("shows unavailable state for %s", async (status) => {
  vi.mocked(api.request).mockRejectedValue(new ApiError(status, "Unavailable"));
  mount();
  await screen.findByRole("heading", { name: "Request unavailable" });
  expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
});
it.each([null, "staff"])("does not request private details for %s", (role) => {
  state.role = role;
  mount();
  expect(screen.getByText("Sign in to continue")).toBeTruthy();
  expect(api.request).not.toHaveBeenCalled();
});
it("waits for the session with account placeholders", () => {
  state.checking = true;
  mount();
  expect(screen.getByLabelText("Loading account content")).toBeTruthy();
  expect(api.request).not.toHaveBeenCalled();
});
