import { afterEach, expect, it, vi } from "vitest";
import { shopNavigation } from "./shop-navigation";
import { read } from "./server";
vi.mock("./server", () => ({ read: vi.fn() }));
afterEach(() => vi.resetAllMocks());
it("groups real subcategories under active parents with catalogue filter destinations", async () => {
  vi.mocked(read).mockImplementation(async (path) => {
    if (path === "/categories")
      return [
        { id: "cake", name: "Cakes", active: true },
        { id: "hidden", name: "Hidden", active: false },
        { id: "grocery", name: "Grocery", active: true },
      ];
    if (path === "/subcategories")
      return [
        { id: "fruit", name: "Fruit cakes", category_id: "cake" },
        { id: "choc / dark", name: "Chocolate cakes", category_id: "cake" },
        { id: "invisible", name: "Hidden subcategory", category_id: "hidden" },
      ];
    return { items: [{ id: "one", name: "Product", images: ["/photo.webp"] }] };
  });
  const menu = await shopNavigation();
  expect(menu.groups.map((group) => group.label)).toEqual(["Cakes", "Grocery"]);
  expect(menu.groups[0]?.entries).toEqual([
    {
      id: "choc / dark",
      label: "Chocolate cakes",
      href: "/shop?category_id=cake&subcategory_id=choc%20%2F%20dark",
    },
    {
      id: "fruit",
      label: "Fruit cakes",
      href: "/shop?category_id=cake&subcategory_id=fruit",
    },
  ]);
  expect(menu.groups[1]?.entries).toEqual([]);
  expect(menu.featuredImage).toBe("/photo.webp");
  expect(read).toHaveBeenCalledTimes(3);
});
it("keeps category destinations when subcategories cannot be read", async () => {
  vi.mocked(read).mockImplementation(async (path) => {
    if (path === "/categories")
      return [{ id: "cake", name: "Cakes", active: true }];
    throw new Error("Unavailable");
  });
  expect((await shopNavigation()).groups).toEqual([
    { id: "cake", label: "Cakes", href: "/shop?category_id=cake", entries: [] },
  ]);
});
it("preserves a safe empty state when category data cannot be read", async () => {
  vi.mocked(read).mockRejectedValue(new Error("Unavailable"));
  expect((await shopNavigation()).groups).toEqual([]);
});
