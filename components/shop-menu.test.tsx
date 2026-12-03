// @vitest-environment jsdom
import React, { type ComponentProps } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { ShopMenu } from "./shop-menu";
const route = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.path }));
vi.mock("next/link", () => ({
  default: ({ children, onClick, ...props }: ComponentProps<"a">) => (
    <a
      {...props}
      onClick={(event) => {
        event.preventDefault();
        onClick?.(event);
      }}
    >
      {children}
    </a>
  ),
}));
const data = {
  groups: [
    {
      id: "cakes",
      label: "Cakes",
      href: "/shop?category_id=cakes",
      entries: [
        {
          id: "chocolate",
          label: "Chocolate cakes",
          href: "/shop?category_id=cakes&subcategory_id=chocolate",
        },
      ],
    },
    {
      id: "bakery",
      label: "Bakery",
      href: "/shop?category_id=bakery",
      entries: [
        {
          id: "bread",
          label: "Breads",
          href: "/shop?category_id=bakery&subcategory_id=bread",
        },
      ],
    },
  ],
};
const promotions = [
  {
    title: "Custom cakes",
    description: "Design your perfect cake",
    href: "/cakes",
    action: "Book now",
  },
  {
    title: "Customer favourites",
    description: "Featured products",
    href: "/shop?featured=true",
    action: "Shop now",
  },
];
function show(mobile = false) {
  vi.stubGlobal(
    "PointerEvent",
    class extends MouseEvent {
      pointerType: string;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerType = init.pointerType ?? "mouse";
      }
    },
  );
  return render(
    <>
      <ShopMenu data={data} promotions={promotions} mobile={mobile} />
      <button>Outside</button>
    </>,
  );
}
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  route.path = "/";
});
it("opens on mouse hover and exposes real category and subcategory destinations", () => {
  show();
  const shop = screen.getByRole("link", { name: "Shop" });
  fireEvent.pointerEnter(shop.parentElement!.parentElement!, {
    pointerType: "mouse",
  });
  expect(screen.getByRole("region", { name: "Shop categories" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Cakes" }).getAttribute("href")).toBe(
    "/shop?category_id=cakes",
  );
  expect(
    screen.getByRole("link", { name: "Chocolate cakes" }).getAttribute("href"),
  ).toBe("/shop?category_id=cakes&subcategory_id=chocolate");
  expect(
    screen
      .getByRole("button", { name: "Close shop categories" })
      .getAttribute("aria-expanded"),
  ).toBe("true");
});
it("keeps the panel open while crossing from the trigger to the dropdown", () => {
  vi.useFakeTimers();
  show();
  const root = screen.getByRole("link", { name: "Shop" }).parentElement!
    .parentElement!;
  fireEvent.pointerEnter(root, { pointerType: "mouse" });
  fireEvent.pointerLeave(root, { pointerType: "mouse" });
  fireEvent.pointerEnter(
    screen.getByRole("region", { name: "Shop categories" }),
    { pointerType: "mouse" },
  );
  act(() => vi.advanceTimersByTime(300));
  expect(screen.getByRole("region", { name: "Shop categories" })).toBeTruthy();
  fireEvent.pointerLeave(root, { pointerType: "mouse" });
  act(() => vi.advanceTimersByTime(300));
  expect(screen.queryByRole("region", { name: "Shop categories" })).toBeNull();
});
it("supports keyboard opening, Escape dismissal and returning focus to the toggle", () => {
  show();
  const toggle = screen.getByRole("button", { name: "Open shop categories" });
  fireEvent.keyDown(toggle, { key: "ArrowDown" });
  fireEvent.keyDown(screen.getByRole("link", { name: "Chocolate cakes" }), {
    key: "Escape",
  });
  expect(screen.queryByRole("region", { name: "Shop categories" })).toBeNull();
  expect(document.activeElement).toBe(toggle);
  fireEvent.click(toggle);
  fireEvent.pointerDown(screen.getByRole("button", { name: "Outside" }));
  expect(screen.queryByRole("region", { name: "Shop categories" })).toBeNull();
});
it("uses tap disclosure on mobile and closes after choosing a subcategory", () => {
  show(true);
  fireEvent.pointerEnter(
    screen.getByRole("link", { name: "Shop" }).parentElement!.parentElement!,
    { pointerType: "mouse" },
  );
  expect(screen.queryByRole("region", { name: "Shop categories" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Open shop categories" }));
  expect(
    screen
      .getByRole("link", { name: /Customer favourites/ })
      .getAttribute("href"),
  ).toBe("/shop?featured=true");
  fireEvent.click(screen.getByRole("link", { name: "Chocolate cakes" }));
  expect(screen.queryByRole("region", { name: "Shop categories" })).toBeNull();
});
it("keeps an all-products destination if category previews are unavailable", () => {
  render(<ShopMenu data={{ groups: [] }} promotions={[]} />);
  fireEvent.click(screen.getByRole("button", { name: "Open shop categories" }));
  expect(
    screen
      .getByRole("link", { name: "View all products" })
      .getAttribute("href"),
  ).toBe("/shop");
  expect(
    screen.getByText(/Categories are temporarily unavailable/),
  ).toBeTruthy();
});
it("retains the closed panel for its exit transition while immediately making its links inaccessible", () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Open shop categories" }));
  const panel = screen.getByRole("region", { name: "Shop categories" });
  fireEvent.click(
    screen.getByRole("button", { name: "Close shop categories" }),
  );
  expect(document.getElementById(panel.id)).toBe(panel);
  expect(panel.hidden).toBe(false);
  expect(panel.getAttribute("aria-hidden")).toBe("true");
  expect(panel.hasAttribute("inert")).toBe(true);
  expect(screen.queryByRole("link", { name: "Chocolate cakes" })).toBeNull();
});
