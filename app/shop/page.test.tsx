// @vitest-environment jsdom
import React, { type ComponentProps } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import Shop from "./page";
import { read } from "../../lib/server";

vi.mock("../../lib/server", () => ({
  base: "http://localhost:8000/api/v1",
  read: vi.fn(),
  metadata: vi.fn(),
  configuration: vi.fn(async () => ({
    content: { sections: [], banners: [] },
  })),
}));
vi.mock("../../components/store", () => ({
  ProductGrid: () => <div>Products</div>,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/link", () => ({
  default: (props: ComponentProps<"a">) => <a {...props} />,
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
it("forwards subcategory selection to the API and preserves it in pagination", async () => {
  vi.mocked(read).mockImplementation(async (path) => {
    if (path === "/categories") return [{ id: "cakes", name: "Cakes" }];
    if (path === "/subcategories")
      return [
        { id: "chocolate", name: "Chocolate cakes", category_id: "cakes" },
      ];
    return { items: [{ id: "product" }], total: 25, page: 2, page_size: 12 };
  });
  render(
    await Shop({
      searchParams: Promise.resolve({
        category_id: "cakes",
        subcategory_id: "chocolate",
        page: "2",
        sort: "price_asc",
      }),
    }),
  );
  const productCall = vi
    .mocked(read)
    .mock.calls.find(([path]) => path.startsWith("/products?"))![0];
  expect(
    new URLSearchParams(productCall.split("?")[1]).get("subcategory_id"),
  ).toBe("chocolate");
  expect(
    screen
      .getByRole("link", { name: "Chocolate cakes", current: true })
      .getAttribute("aria-current"),
  ).toBe("true");
  for (const label of ["Previous page", "Next page"]) {
    const params = new URL(
      screen.getByRole("link", { name: label }).getAttribute("href")!,
      "http://localhost",
    ).searchParams;
    expect(params.get("category_id")).toBe("cakes");
    expect(params.get("subcategory_id")).toBe("chocolate");
    expect(params.get("sort")).toBe("price_asc");
  }
});

it("shows all subcategory groups without treating All Products or availability as filters", async () => {
  vi.mocked(read).mockImplementation(async (path) => {
    if (path === "/categories")
      return [
        { id: "cakes", name: "Cakes" },
        { id: "bakery", name: "Bakery" },
      ];
    if (path === "/subcategories")
      return [
        { id: "chocolate", name: "Chocolate cakes", category_id: "cakes" },
        { id: "bread", name: "Bread", category_id: "bakery" },
      ];
    return { items: [], total: 0, page: 1, page_size: 12 };
  });
  render(await Shop({ searchParams: Promise.resolve({ available: "true" }) }));
  expect(screen.getByRole("link", { name: "Bread" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Chocolate cakes" })).toBeTruthy();
  expect(screen.queryByLabelText("Selected filters")).toBeNull();
  expect(screen.queryByText("Availability")).toBeNull();
  expect(
    vi
      .mocked(read)
      .mock.calls.find(([path]) => path.startsWith("/products?"))![0],
  ).not.toContain("available");
});
it("limits subcategory groups to the selected category", async () => {
  vi.mocked(read).mockImplementation(async (path) => {
    if (path === "/categories")
      return [
        { id: "cakes", name: "Cakes" },
        { id: "bakery", name: "Bakery" },
      ];
    if (path === "/subcategories")
      return [
        { id: "chocolate", name: "Chocolate cakes", category_id: "cakes" },
        { id: "bread", name: "Bread", category_id: "bakery" },
      ];
    return { items: [], total: 0, page: 1, page_size: 12 };
  });
  render(
    await Shop({ searchParams: Promise.resolve({ category_id: "cakes" }) }),
  );
  expect(screen.queryByRole("link", { name: "Bread" })).toBeNull();
  expect(screen.getByRole("link", { name: "Chocolate cakes" })).toBeTruthy();
  expect(screen.getByText("Category: Cakes")).toBeTruthy();
});
