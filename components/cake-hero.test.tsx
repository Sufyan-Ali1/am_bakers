// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { CakeHero } from "./cake-hero";
import { createCakeScene } from "./cake-scene";
const scene = vi.hoisted(() => ({
  pause: vi.fn(),
  active: vi.fn(),
  dispose: vi.fn(),
}));
vi.mock("./cake-scene", () => ({ createCakeScene: vi.fn(async () => scene) }));
vi.mock("./store", () => ({
  image: (s: string) => s,
  useStore: () => ({ config: { theme: { secondary: "#d4af37" } } }),
}));
const layers = [
  {
    image_url: "/plate.webp",
    alt: "Plate",
    x: 0,
    y: 0,
    scale: 1,
    rotation: 0,
    delay_ms: 0,
  },
];
function motion(reduced: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: reduced,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
}
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
it("loads the scene lazily, supports pausing and releases rendering resources on unmount", async () => {
  motion(false);
  const view = render(
    <CakeHero
      poster="/cake.png"
      label="Cake preview"
      layers={layers}
      enabled
    />,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Pause cake animation" }),
  );
  expect(scene.pause).toHaveBeenLastCalledWith(true);
  fireEvent.click(
    screen.getByRole("button", { name: "Resume cake animation" }),
  );
  expect(scene.pause).toHaveBeenLastCalledWith(false);
  view.unmount();
  expect(scene.dispose).toHaveBeenCalledTimes(1);
});
it("retains the static cake image and avoids WebGL for reduced-motion preferences", async () => {
  motion(true);
  render(
    <CakeHero
      poster="/cake.png"
      label="Cake preview"
      layers={layers}
      enabled
    />,
  );
  await waitFor(() => expect(screen.getByAltText("Cake preview")).toBeTruthy());
  expect(createCakeScene).not.toHaveBeenCalled();
  expect(screen.queryByRole("button")).toBeNull();
});
it("falls back to the poster if WebGL cannot initialize", async () => {
  motion(false);
  vi.mocked(createCakeScene).mockRejectedValueOnce(new Error("No WebGL"));
  render(
    <CakeHero
      poster="/cake.png"
      label="Cake preview"
      layers={layers}
      enabled
    />,
  );
  await waitFor(() => expect(createCakeScene).toHaveBeenCalled());
  expect(screen.getByAltText("Cake preview")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

it("does not restart an active scene when equal configuration data is refreshed", async () => {
  motion(false);
  const view = render(
    <CakeHero
      poster="/cake.png"
      label="Cake preview"
      layers={layers}
      enabled
    />,
  );
  await screen.findByRole("button", { name: "Pause cake animation" });
  view.rerender(
    <CakeHero
      poster="/cake.png"
      label="Cake preview"
      layers={layers.map((layer) => ({ ...layer }))}
      enabled
    />,
  );
  expect(createCakeScene).toHaveBeenCalledTimes(1);
  expect(scene.dispose).not.toHaveBeenCalled();
});
it("keeps the photographic poster when a business has no configured assembly layers", () => {
  motion(false);
  render(<CakeHero poster="/cake.png" label="Cake preview" enabled />);
  expect(screen.getByAltText("Cake preview")).toBeTruthy();
  expect(createCakeScene).not.toHaveBeenCalled();
});
it("cancels pending image loading and releases a scene that resolves after navigation", async () => {
  motion(false);
  let resolve: (value: typeof scene) => void = () => {};
  vi.mocked(createCakeScene).mockReturnValueOnce(
    new Promise<typeof scene>((done) => {
      resolve = done;
    }),
  );
  const view = render(
    <CakeHero
      poster="/cake.png"
      label="Cake preview"
      layers={layers}
      enabled
    />,
  );
  await waitFor(() => expect(createCakeScene).toHaveBeenCalled());
  const signal = vi.mocked(createCakeScene).mock.calls[0]![2];
  view.unmount();
  expect(signal.aborted).toBe(true);
  resolve(scene);
  await waitFor(() => expect(scene.dispose).toHaveBeenCalledTimes(1));
});
