// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { HeaderActions } from "./header-actions";
const props = {
  signedIn: false,
  checking: true,
  customerAccounts: true,
  guestCheckout: true,
  cartQuantity: null,
  cartLoading: true,
};
afterEach(cleanup);
it("keeps order and cake history out of header actions", () => {
  render(<HeaderActions {...props} />);
  expect(screen.queryByRole("link", { name: /My orders/i })).toBeNull();
  expect(screen.queryByRole("link", { name: "Cake requests" })).toBeNull();
});
it("does not flash an empty cart during loading and preserves the same control slots after sign-in", () => {
  const view = render(<HeaderActions {...props} />);
  const pending = screen.getByRole("link", { name: "Cart (loading)" });
  const cartClass = pending.className;
  const accountClass = screen.getByRole("link", { name: "Sign in" }).className;
  expect(pending.textContent).toBe("…");
  expect(pending.getAttribute("aria-busy")).toBe("true");
  view.rerender(
    <HeaderActions
      {...props}
      signedIn
      checking={false}
      cartQuantity={12}
      cartLoading={false}
    />,
  );
  expect(screen.getByRole("link", { name: "Profile" }).className).toBe(
    accountClass,
  );
  expect(
    screen.getByRole("link", { name: "Profile" }).getAttribute("href"),
  ).toBe("/account");
  expect(screen.getByRole("link", { name: "Cart (12)" }).className).toBe(
    cartClass,
  );
  expect(screen.getByRole("link", { name: "Cart (12)" }).textContent).toBe(
    "12",
  );
});
it("keeps large quantities compact while preserving the full accessible count", () => {
  render(
    <HeaderActions
      {...props}
      checking={false}
      cartQuantity={137}
      cartLoading={false}
    />,
  );
  expect(screen.getByRole("link", { name: "Cart (137)" }).textContent).toBe(
    "99+",
  );
});
it("shows a genuine zero only after an empty cart is known", () => {
  const view = render(
    <HeaderActions
      {...props}
      checking={false}
      cartLoading={false}
      customerAccounts={false}
    />,
  );
  expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
  expect(
    screen.getByRole("link", { name: "Cart (count unavailable)" }).textContent,
  ).toBe("—");
  view.rerender(
    <HeaderActions
      {...props}
      checking={false}
      cartLoading={false}
      customerAccounts={false}
      cartQuantity={0}
    />,
  );
  expect(screen.getByRole("link", { name: "Cart (0)" }).textContent).toBe("0");
});

it("keeps cart and profile controls at the right", () => {
  render(
    <HeaderActions
      {...props}
      signedIn
      checking={false}
      cartQuantity={2}
      cartLoading={false}
    />,
  );
  expect(
    screen.getAllByRole("link").map((link) => link.getAttribute("href")),
  ).toEqual(["/cart", "/account"]);
  expect(
    screen.getByRole("link", { name: "Cart (2)" }).querySelector("svg"),
  ).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Profile" }).querySelector("svg"),
  ).toBeTruthy();
});
