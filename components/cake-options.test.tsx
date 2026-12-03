// @vitest-environment jsdom
import React, { useState } from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { components } from "@retail/types";
import { CakeOptions } from "./cake-options";

afterEach(cleanup);
const catalog: components["CakePricingResponse"] = {
  version: 1,
  currency: "PKR",
  exponent: 2,
  pricing: {
    enabled: true,
    sizes: [
      {
        id: "small",
        name: "1 Pound",
        price_minor: 100000,
        active: true,
        description: "Serves 6–8",
      },
    ],
    flavours: [
      {
        id: "vanilla",
        name: "Vanilla",
        price_minor: 0,
        active: true,
        image_url: "/branding/am-bakers/cake-flavours.png",
        image_crop: [0, 0, 33.333333333333336, 50],
      },
    ],
    groups: [
      {
        id: "shape",
        name: "Shape",
        required: true,
        selection: "single",
        active: true,
        options: [
          { id: "round", name: "Round", price_minor: 0, active: true },
          { id: "heart", name: "Heart", price_minor: 20000, active: true },
        ],
      },
      {
        id: "toppings",
        name: "Toppings",
        required: false,
        selection: "multiple",
        active: true,
        options: [
          {
            id: "fruit",
            name: "Fresh Fruit",
            price_minor: 10000,
            active: true,
          },
          {
            id: "drip",
            name: "Chocolate Drip",
            price_minor: 20000,
            active: true,
          },
        ],
      },
    ],
  },
};
function Harness() {
  const [selection, setSelection] = useState<components["CakeSelection"]>({
    size_id: "",
    flavour_id: "",
    extras: [],
  });
  return (
    <>
      <CakeOptions
        catalog={catalog}
        selection={selection}
        onChange={setSelection}
        locale="en"
      />
      <output data-testid="selection">{JSON.stringify(selection)}</output>
    </>
  );
}
it("keeps a single shape while allowing multiple toppings and removing a topping", () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole("radio", { name: /Round/ }));
  fireEvent.click(screen.getByRole("radio", { name: /Heart/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: /Fresh Fruit/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: /Chocolate Drip/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: /Fresh Fruit/ }));
  expect(
    JSON.parse(screen.getByTestId("selection").textContent!).extras,
  ).toEqual([
    { group_id: "shape", option_id: "heart" },
    { group_id: "toppings", option_id: "drip" },
  ]);
});
it("sends configured option IDs when choosing size and flavour", () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole("radio", { name: /1 Pound/ }));
  fireEvent.click(screen.getByRole("radio", { name: /Vanilla/ }));
  expect(JSON.parse(screen.getByTestId("selection").textContent!)).toEqual({
    size_id: "small",
    flavour_id: "vanilla",
    extras: [],
  });
  expect(screen.getByText("Serves 6–8")).toBeTruthy();
  const photo = screen.getByRole("img", { name: "Vanilla" });
  expect(photo.style.backgroundSize).toBe("300% 200%");
});
