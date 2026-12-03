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
import { Addresses } from "./account";
import { api } from "./store";
vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("./store", async (original) => ({
  ...(await original<typeof import("./store")>()),
  api: { request: vi.fn() },
  useStore: () => ({
    user: { id: "buyer", name: "Buyer", role: "customer" },
    config: profile,
  }),
  RequireCustomer: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
let cache: QueryClient;
const address = {
  id: "address",
  details: { line: "12 Test Street", city: "Test City", phone: "03001234567" },
};
function mount() {
  cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={cache}>
      <Addresses />
    </QueryClientProvider>,
  );
}
function openForm() {
  fireEvent.click(screen.getByRole("button", { name: "Add address" }));
  const dialog = screen.getByRole("dialog", { name: "Add a new address" });
  fireEvent.change(within(dialog).getByLabelText("Address line"), {
    target: { value: address.details.line },
  });
  fireEvent.change(within(dialog).getByLabelText("City"), {
    target: { value: address.details.city },
  });
  fireEvent.change(within(dialog).getByLabelText("Phone"), {
    target: { value: address.details.phone },
  });
  return dialog.querySelector("form")!;
}
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
  cache.clear();
  vi.resetAllMocks();
});
it("shows the active sidebar, empty state and saves through the dialog with one submission", async () => {
  let saved = false;
  let finish!: (value: unknown) => void;
  vi.mocked(api.request).mockImplementation(async (_path, options) => {
    if (options?.method === "POST")
      return new Promise((resolve) => {
        finish = (value) => {
          saved = true;
          resolve(value);
        };
      });
    return saved ? [address] : [];
  });
  mount();
  await screen.findByText("No saved addresses yet");
  expect(
    within(screen.getByRole("navigation", { name: "Account navigation" }))
      .getByRole("link", { name: "Saved addresses" })
      .getAttribute("aria-current"),
  ).toBe("page");
  const form = openForm();
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(
    vi
      .mocked(api.request)
      .mock.calls.filter(([, options]) => options?.method === "POST"),
  ).toHaveLength(1);
  expect(
    screen
      .getByRole("button", { name: "Save address" })
      .hasAttribute("disabled"),
  ).toBe(true);
  finish(address);
  await screen.findByRole("heading", { name: address.details.line });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(api.request).toHaveBeenCalledWith("/me/addresses", {
    method: "POST",
    body: JSON.stringify(address.details),
  });
});
it("keeps a failed save open and allows retry", async () => {
  vi.mocked(api.request).mockImplementation(async (_path, options) => {
    if (options?.method === "POST")
      throw new Error("Address could not be saved");
    return [];
  });
  mount();
  const form = openForm();
  fireEvent.submit(form);
  await screen.findByText("Address could not be saved");
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect((screen.getByLabelText("City") as HTMLInputElement).value).toBe(
    address.details.city,
  );
  fireEvent.submit(form);
  await waitFor(() =>
    expect(
      vi.mocked(api.request).mock.calls.filter(([, o]) => o?.method === "POST"),
    ).toHaveLength(2),
  );
});
it("blocks duplicate deletes, shows failure, and refreshes after a successful retry", async () => {
  let deleted = false;
  let reject!: (error: Error) => void;
  vi.mocked(api.request).mockImplementation(async (_path, options) => {
    if (options?.method === "DELETE")
      return new Promise((_resolve, failure) => {
        reject = failure;
      });
    return deleted ? [] : [address];
  });
  mount();
  const button = await screen.findByRole("button", {
    name: `Delete address: ${address.details.line}`,
  });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(
    vi.mocked(api.request).mock.calls.filter(([, o]) => o?.method === "DELETE"),
  ).toHaveLength(1);
  reject(new Error("Delete failed"));
  await screen.findByText("Delete failed");
  expect(screen.getByText(address.details.city)).toBeTruthy();
  vi.mocked(api.request).mockImplementation(async (_path, options) => {
    if (options?.method === "DELETE") {
      deleted = true;
      return null;
    }
    return deleted ? [] : [address];
  });
  fireEvent.click(button);
  await screen.findByText("No saved addresses yet");
  expect(screen.queryByText("Delete failed")).toBeNull();
  expect(api.request).toHaveBeenCalledWith("/me/addresses/address", {
    method: "DELETE",
  });
});
