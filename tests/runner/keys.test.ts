import { describe, expect, it } from "vitest";
import { ALLOWED_KEYS, toPlaywrightKey } from "../../runner/keys.ts";

describe("allowed keys", () => {
  it("are exactly the keyboard keys in agent.md", () => {
    expect([...ALLOWED_KEYS]).toEqual([
      "Tab", "Shift+Tab", "Enter", "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Escape",
    ]);
  });

  it("map to Playwright key names", () => {
    expect(toPlaywrightKey("Space")).toBe(" ");
    expect(toPlaywrightKey("Shift+Tab")).toBe("Shift+Tab");
    expect(toPlaywrightKey("Escape")).toBe("Escape");
  });

  it("refuse anything else (no mouse, no shortcuts, no typing through keys)", () => {
    for (const k of ["Click", "a", "Control+L", "F5", "Alt+ArrowLeft", "Meta+W", "", "tab"]) {
      expect(toPlaywrightKey(k)).toBeNull();
    }
  });
});
