// The only keys the runner will ever press (agent.md press_key). There is no mouse API at all.
export const ALLOWED_KEYS = [
  "Tab",
  "Shift+Tab",
  "Enter",
  "Space",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Escape",
] as const;

export type AllowedKey = (typeof ALLOWED_KEYS)[number];

const TO_PLAYWRIGHT: Record<AllowedKey, string> = {
  Tab: "Tab",
  "Shift+Tab": "Shift+Tab",
  Enter: "Enter",
  Space: " ",
  ArrowUp: "ArrowUp",
  ArrowDown: "ArrowDown",
  ArrowLeft: "ArrowLeft",
  ArrowRight: "ArrowRight",
  Escape: "Escape",
};

export function isAllowedKey(key: string): key is AllowedKey {
  return (ALLOWED_KEYS as readonly string[]).includes(key);
}

/** Playwright key name for an allowed key, or null when the key is not allowed. */
export function toPlaywrightKey(key: string): string | null {
  return isAllowedKey(key) ? TO_PLAYWRIGHT[key] : null;
}
