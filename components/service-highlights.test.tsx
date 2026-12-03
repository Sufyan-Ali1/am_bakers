// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { businessConfigSchema } from "../packages/validation/src/index";
import profile from "../branding/am-bakers/config.json";
import { ServiceHighlights, openingHoursSummary } from "./service-highlights";
const config = businessConfigSchema.parse({ ...profile, version: 1 });
afterEach(cleanup);
it("summarizes actual daily hours without timezone conversion or invented missing days", () => {
  expect(
    openingHoursSummary(
      Object.fromEntries(
        ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((day) => [
          day,
          ["08:00", "23:00"],
        ]),
      ),
    ),
  ).toEqual(["Daily 8:00 AM – 11:00 PM"]);
  expect(
    openingHoursSummary({
      mon: ["09:00", "18:00"],
      tue: ["09:00", "18:00"],
      sun: [],
    }),
  ).toEqual(["Mon–Tue 9:00 AM – 6:00 PM", "Sun Closed"]);
  expect(openingHoursSummary({})).toEqual([]);
});
it("shows the four reference cards while retaining safe missing-contact and missing-hours states", () => {
  render(
    <ServiceHighlights
      config={{
        ...config,
        identity: { ...config.identity, phone: null, whatsapp_url: null },
        settings: { ...config.settings, opening_hours: {} },
      }}
    />,
  );
  expect(
    screen.getByRole("heading", { name: "Delivery, Pickup & Support" }),
  ).toBeTruthy();
  for (const name of [
    "Operating Hours",
    "Home Delivery",
    "Store Pickup",
    "Customer Support",
  ])
    expect(screen.getByRole("heading", { name })).toBeTruthy();
  expect(
    screen.getByText("Contact us for current opening hours."),
  ).toBeTruthy();
  expect(
    screen.getByRole("link", { name: /Customer Support/ }).getAttribute("href"),
  ).toBe("/#store-contact");
  expect(screen.queryByText("Daily 8:00 AM – 11:00 PM")).toBeNull();
});
it("respects disabled delivery, paused pickup and the configured support phone", () => {
  render(
    <ServiceHighlights
      config={{
        ...config,
        features: { ...config.features, home_delivery: false },
        settings: { ...config.settings, pickup_available: false },
        identity: { ...config.identity, phone: "+923001112233" },
      }}
    />,
  );
  expect(screen.queryByRole("heading", { name: "Home Delivery" })).toBeNull();
  expect(screen.getByText("Pickup is temporarily unavailable.")).toBeTruthy();
  expect(
    screen.getByRole("link", { name: /Store Pickup/ }).getAttribute("href"),
  ).toBe("/#store-contact");
  expect(
    screen.getByRole("link", { name: /Customer Support/ }).getAttribute("href"),
  ).toBe("tel:+923001112233");
});
