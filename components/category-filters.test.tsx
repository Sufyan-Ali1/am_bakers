// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { components } from "@retail/types";
import { CategoryFilters } from "./category-filters";

afterEach(cleanup);
const categories: components["CategoryResponse"][] = [
  {
    id: "cakes",
    name: "Cakes",
    slug: "cakes",
    active: true,
    created_at: "2026-12-02T00:00:00Z",
  },
  {
    id: "bakery",
    name: "Bakery",
    slug: "bakery",
    active: true,
    created_at: "2026-12-02T00:00:00Z",
  },
];
const subcategories: components["SubcategoryResponse"][] = [
  {
    id: "chocolate",
    name: "Chocolate cakes",
    slug: "chocolate",
    category_id: "cakes",
    created_at: "2026-12-02T00:00:00Z",
  },
  {
    id: "bread",
    name: "Breads",
    slug: "bread",
    category_id: "bakery",
    created_at: "2026-12-02T00:00:00Z",
  },
];
it("keeps the linked subcategory selected and clears it when switching category", () => {
  render(
    <form>
      <CategoryFilters
        categories={categories}
        subcategories={subcategories}
        categoryId="cakes"
        subcategoryId="chocolate"
      />
    </form>,
  );
  const sub = screen.getByLabelText("Subcategory") as HTMLSelectElement;
  expect(sub.value).toBe("chocolate");
  expect(screen.queryByRole("option", { name: "Breads" })).toBeNull();
  fireEvent.change(screen.getByLabelText("Category"), {
    target: { value: "bakery" },
  });
  expect(sub.value).toBe("");
  expect(screen.getByRole("option", { name: "Breads" })).toBeTruthy();
  expect(screen.queryByRole("option", { name: "Chocolate cakes" })).toBeNull();
});
it("selecting a subcategory chooses its parent and submits both filters", () => {
  const { container } = render(
    <form>
      <CategoryFilters
        categories={categories}
        subcategories={subcategories}
        categoryId=""
        subcategoryId=""
      />
    </form>,
  );
  fireEvent.change(screen.getByLabelText("Subcategory"), {
    target: { value: "bread" },
  });
  const form = new FormData(container.querySelector("form")!);
  expect(form.get("category_id")).toBe("bakery");
  expect(form.get("subcategory_id")).toBe("bread");
});
