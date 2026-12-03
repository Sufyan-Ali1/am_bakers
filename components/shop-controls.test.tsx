// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ShopSort, ShopSidebar } from "./shop-controls";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("applies sorting immediately, preserves filters and resets pagination", () => {
  render(
    <ShopSort
      total={24}
      query="category_id=cakes&subcategory_id=chocolate&q=fudge&featured=true&page=3&sort=name_asc"
    />,
  );
  fireEvent.change(screen.getByRole("combobox", { name: "Sort by" }), {
    target: { value: "price_desc" },
  });
  const params = new URL(push.mock.calls[0]![0], "http://localhost")
    .searchParams;
  expect(params.get("sort")).toBe("price_desc");
  expect(params.get("category_id")).toBe("cakes");
  expect(params.get("subcategory_id")).toBe("chocolate");
  expect(params.get("q")).toBe("fudge");
  expect(params.get("featured")).toBe("true");
  expect(params.has("page")).toBe(false);
  expect(push.mock.calls[0]![1]).toEqual({ scroll: false });
  expect(screen.queryByRole("button")).toBeNull();
});

it("keeps the sidebar offset in sync with the responsive header height", () => {
  let resize: () => void = () => {};
  const disconnect = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe = vi.fn();
      disconnect = disconnect;
    },
  );
  const { unmount } = render(
    <div className="store">
      <div className="site-header" />
      <ShopSidebar>Filters</ShopSidebar>
    </div>,
  );
  const header = document.querySelector(".site-header")!;
  vi.spyOn(header, "getBoundingClientRect").mockReturnValue({
    height: 112,
  } as DOMRect);
  resize();
  expect(
    screen
      .getByRole("complementary")
      .style.getPropertyValue("--shop-header-height"),
  ).toBe("112px");
  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});
