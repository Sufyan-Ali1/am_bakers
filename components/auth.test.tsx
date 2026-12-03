// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import profile from "../branding/am-bakers/config.json";
import { Auth } from "./account";

const request = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams("next=/cart"),
}));
vi.mock("./store", async (original) => ({
  ...(await original<typeof import("./store")>()),
  api: { request },
  useStore: () => ({ config: profile }),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it.each([false, true])(
  "reveals and hides the same password without submitting (register=%s)",
  (register) => {
    render(<Auth register={register} />);
    const input = screen.getByLabelText("Password") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "a long test password" } });
    expect(input.type).toBe("password");
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(toggle.getAttribute("type")).toBe("button");
    expect(toggle.getAttribute("aria-controls")).toBe(input.id);
    fireEvent.click(toggle);
    expect(input.type).toBe("text");
    expect(input.value).toBe("a long test password");
    expect(
      screen
        .getByRole("button", { name: "Hide password" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(input.type).toBe("password");
    expect(input.value).toBe("a long test password");
    expect(request).not.toHaveBeenCalled();
    expect(input.autocomplete).toBe(
      register ? "new-password" : "current-password",
    );
    if (register)
      expect(input.getAttribute("aria-describedby")).toBe("auth-password-help");
  },
);
