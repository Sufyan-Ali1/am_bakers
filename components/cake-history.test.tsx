// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import config from "../branding/am-bakers/config.json";
import { Cakes } from "./cakes";
import { api } from "./store";
vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("./store", async (original) => ({
  ...(await original<typeof import("./store")>()),
  api: { request: vi.fn() },
  useStore: () => ({
    user: { id: "buyer", name: "Buyer", role: "customer" },
    config,
  }),
  RequireCustomer: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
let cache: QueryClient;
function mount() {
  cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={cache}>
      <Cakes />
    </QueryClientProvider>,
  );
}
afterEach(() => {
  window.history.replaceState({}, "", "/");
  cleanup();
  cache.clear();
  vi.resetAllMocks();
});
const booking = {
  id: "cake-1",
  status: "quoted",
  required_at: "2033-01-01T12:00:00Z",
  quote_minor: 12345,
  details: {
    flavour: "Vanilla",
    weight: "2 pounds",
    quotation: { total_minor: 12345, currency: "USD", exponent: 2 },
  },
};
it("shows the shared sidebar, individual request cards, historical quote and detail links", async () => {
  vi.mocked(api.request).mockResolvedValue([
    booking,
    { ...booking, id: "cake-2" },
  ]);
  mount();
  const links = await screen.findAllByRole("link", {
    name: /Vanilla · 2 pounds/,
  });
  expect(links).toHaveLength(2);
  expect(links[0]!.getAttribute("href")).toBe("/account/cakes/cake-1");
  expect(links[0]!.className).toBe("account-history-order");
  expect(links[0]!.textContent).toContain("$123.45");
  expect(links[0]!.textContent).toContain("View request");
  expect(screen.getByRole("region", { name: "Cake requests" })).toBeTruthy();
  const nav = screen.getByRole("navigation", { name: "Account navigation" });
  expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe(
    "Cake requests",
  );
});
it("distinguishes loading, failed and empty requests and supports retry and refresh", async () => {
  let reject!: (error: Error) => void;
  vi.mocked(api.request).mockImplementation(
    () =>
      new Promise((_resolve, failure) => {
        reject = failure;
      }),
  );
  mount();
  expect(screen.getByText("Loading…")).toBeTruthy();
  expect(screen.queryByText("No cake requests yet")).toBeNull();
  reject(new Error("Requests unavailable"));
  await screen.findByText("Requests unavailable");
  expect(screen.queryByText("No cake requests yet")).toBeNull();
  vi.mocked(api.request).mockResolvedValue([]);
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByText("No cake requests yet");
  vi.mocked(api.request).mockResolvedValue([booking]);
  fireEvent.click(screen.getByRole("button", { name: "Refresh requests" }));
  await screen.findByRole("link", { name: /Vanilla · 2 pounds/ });
});

it("opens the pending quotation view from the overview card", async () => {
  window.history.replaceState({}, "", "/account/cakes?status=quoted");
  vi.mocked(api.request).mockResolvedValue([booking]);
  mount();
  await screen.findByRole("heading", { name: "Pending quotations" });
  await screen.findByRole("link", { name: /Vanilla · 2 pounds/ });
  expect(api.request).toHaveBeenCalledWith("/cake-bookings?status=quoted");
  expect(
    screen
      .getByRole("link", { name: "View all cake bookings" })
      .getAttribute("href"),
  ).toBe("/account/cakes");
});
